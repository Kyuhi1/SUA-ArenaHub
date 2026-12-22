using System.Diagnostics;

namespace ArenaHub.Heartbeat;

// V ozadju vsakih 30 s preveri svoj /health in rezultat pošlje v Status Monitor vsakega člana ekipe.
public class HeartbeatSender : BackgroundService
{
    private readonly IConfiguration config;
    private readonly string application;
    private readonly HttpClient http = new HttpClient();

    public HeartbeatSender(IConfiguration config, IHostEnvironment environment)
    {
        this.config = config;
        application = environment.ApplicationName;
        http.Timeout = TimeSpan.FromSeconds(10);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await Task.Delay(30000, stoppingToken);

            Stopwatch stopwatch = Stopwatch.StartNew();
            string status = await CheckHealth();
            int responseTime = (int)stopwatch.ElapsedMilliseconds;

            await Send(config["HEARTBEAT_URL_KUHAR"], status, responseTime);
            await Send(config["HEARTBEAT_URL_BEVC"], status, responseTime);
            await Send(config["HEARTBEAT_URL_BRUNEC"], status, responseTime);
        }
    }

    private async Task<string> CheckHealth()
    {
        try
        {
            HttpResponseMessage response = await http.GetAsync("http://localhost:8080/health");
            if (response.IsSuccessStatusCode)
            {
                return "UP";
            }
            return "DOWN";
        }
        catch (Exception)
        {
            return "DOWN";
        }
    }

    private async Task Send(string? url, string status, int responseTime)
    {
        if (string.IsNullOrEmpty(url))
        {
            return; // član še nima svoje storitve v oblaku
        }

        try
        {
            var heartbeat = new { imeStoritve = application, status = status, odzivniCasMs = responseTime };
            HttpResponseMessage response = await http.PostAsJsonAsync(url, heartbeat);
            response.EnsureSuccessStatusCode();
        }
        catch (Exception e)
        {
            Console.WriteLine("Heartbeat ni poslan na " + url + ": " + e.Message);
        }
    }
}
