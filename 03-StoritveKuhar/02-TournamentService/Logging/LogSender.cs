using System.Text;
using System.Text.Json;
using RabbitMQ.Client;

namespace ArenaHub.Logging;

// V ozadju vsako sekundo pošlje čakajoče loge v RabbitMQ.
// Če RabbitMQ ne deluje, logi ostanejo v čakalni vrsti do naslednjega poskusa.
public class LogSender : BackgroundService
{
    private readonly LogQueue queue;
    private readonly string rabbitMqUrl;

    public LogSender(LogQueue queue, IConfiguration config)
    {
        this.queue = queue;
        rabbitMqUrl = config["RabbitMq"]!;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await Task.Delay(1000, stoppingToken);

            if (queue.Logs.IsEmpty)
            {
                continue;
            }

            try
            {
                await SendLogs();
            }
            catch (Exception e)
            {
                Console.WriteLine("RabbitMQ ni dosegljiv: " + e.Message);
            }
        }
    }

    private async Task SendLogs()
    {
        ConnectionFactory factory = new ConnectionFactory();
        factory.Uri = new Uri(rabbitMqUrl);

        await using IConnection connection = await factory.CreateConnectionAsync();
        await using IChannel channel = await connection.CreateChannelAsync();

        // exchange, vrsta in njuna povezava; če že obstajajo, se ne zgodi nič
        await channel.ExchangeDeclareAsync("arenahub.logs", ExchangeType.Fanout, durable: true);
        await channel.QueueDeclareAsync("arenahub.logging", durable: true, exclusive: false, autoDelete: false);
        await channel.QueueBindAsync("arenahub.logging", "arenahub.logs", routingKey: "");

        BasicProperties properties = new BasicProperties();
        properties.Persistent = true; // sporočilo preživi ponovni zagon RabbitMQ
        properties.ContentType = "application/json";

        while (queue.Logs.TryPeek(out LogEntry? log))
        {
            string json = JsonSerializer.Serialize(log, JsonSerializerOptions.Web);
            byte[] body = Encoding.UTF8.GetBytes(json);
            await channel.BasicPublishAsync("arenahub.logs", routingKey: "", mandatory: false, properties, body);

            queue.Logs.TryDequeue(out log); // iz čakalne vrste ga odstrani šele po pošiljanju
        }
    }
}
