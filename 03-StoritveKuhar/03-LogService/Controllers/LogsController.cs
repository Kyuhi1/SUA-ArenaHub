using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;
using RabbitMQ.Client.Exceptions;

namespace LogService.Controllers;

[ApiController]
[Route("logs")]
public class LogsController : ControllerBase
{
    private readonly LogDb db;
    private readonly string rabbitMqUrl;

    public LogsController(LogDb db, IConfiguration config)
    {
        this.db = db;
        rabbitMqUrl = config["RabbitMq"]!;
    }

    // POST /logs – prenese vse loge iz RabbitMQ in jih shrani v bazo.
    [HttpPost]
    public async Task<IActionResult> SaveLogs()
    {
        try
        {
            int saved = await MoveLogsToDatabase();
            return Ok(new { saved });
        }
        catch (BrokerUnreachableException)
        {
            return Problem(statusCode: 503, title: "RabbitMQ ni dosegljiv");
        }
    }

    // GET /logs/2026-12-01/2026-12-22 – logi med datumoma, vključno z obema dnevoma (UTC).
    [HttpGet("{datumOd}/{datumDo}")]
    public async Task<List<LogEntry>> GetLogs(DateOnly datumOd, DateOnly datumDo)
    {
        DateTime from = datumOd.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        DateTime to = datumDo.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);

        return await db.Logs
            .Where(log => log.Timestamp >= from && log.Timestamp <= to)
            .OrderBy(log => log.Timestamp)
            .ToListAsync();
    }

    // DELETE /logs – izbriše vse loge iz baze.
    [HttpDelete]
    public async Task<IActionResult> DeleteLogs()
    {
        await db.Logs.ExecuteDeleteAsync();
        return NoContent();
    }

    private async Task<int> MoveLogsToDatabase()
    {
        ConnectionFactory factory = new ConnectionFactory();
        factory.Uri = new Uri(rabbitMqUrl);

        await using IConnection connection = await factory.CreateConnectionAsync();
        await using IChannel channel = await connection.CreateChannelAsync();

        // vrsta mora obstajati, tudi če še nobena storitev ni poslala loga
        QueueDeclareOk queue = await channel.QueueDeclareAsync("arenahub.logging", durable: true, exclusive: false, autoDelete: false);

        // prenese sporočila, ki so v vrsti ob klicu; novejša počakajo na naslednji klic
        int saved = 0;
        ulong lastMessage = 0;
        for (int i = 0; i < queue.MessageCount; i++)
        {
            BasicGetResult? message = await channel.BasicGetAsync("arenahub.logging", autoAck: false);
            if (message == null)
            {
                break;
            }

            string json = Encoding.UTF8.GetString(message.Body.Span);
            LogEntry log = JsonSerializer.Deserialize<LogEntry>(json, JsonSerializerOptions.Web)!;
            log.Timestamp = log.Timestamp.ToUniversalTime(); // baza sprejme samo UTC
            db.Logs.Add(log);

            lastMessage = message.DeliveryTag;
            saved++;
        }

        await db.SaveChangesAsync();

        // iz vrste jih odstrani šele, ko so shranjena v bazi
        if (saved > 0)
        {
            await channel.BasicAckAsync(lastMessage, multiple: true);
        }

        return saved;
    }
}
