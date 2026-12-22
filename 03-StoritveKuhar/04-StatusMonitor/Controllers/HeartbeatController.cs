using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace StatusMonitor.Controllers;

[ApiController]
[Route("heartbeat")]
public class HeartbeatController : ControllerBase
{
    // storitve se javijo vsakih 30 s; po treh izpuščenih heartbeatih je storitev DOWN
    private const int MaxSeconds = 90;

    private readonly StatusDb db;

    public HeartbeatController(StatusDb db)
    {
        this.db = db;
    }

    // POST /heartbeat – storitev javi, da deluje.
    [HttpPost]
    public async Task<IActionResult> SaveHeartbeat(HeartbeatRequest request)
    {
        Heartbeat heartbeat = new Heartbeat();
        heartbeat.ImeStoritve = request.ImeStoritve;
        heartbeat.Status = request.Status;
        heartbeat.OdzivniCasMs = request.OdzivniCasMs;
        heartbeat.Cas = DateTime.UtcNow;

        db.Heartbeats.Add(heartbeat);
        await db.SaveChangesAsync();
        return StatusCode(201);
    }

    // GET /heartbeat – trenutni status vseh storitev.
    [HttpGet]
    public async Task<List<Heartbeat>> GetAll()
    {
        List<string> names = await db.Heartbeats
            .Select(h => h.ImeStoritve)
            .Distinct()
            .OrderBy(name => name)
            .ToListAsync();

        List<Heartbeat> result = new List<Heartbeat>();
        foreach (string name in names)
        {
            Heartbeat? last = await GetLast(name);
            result.Add(last!);
        }
        return result;
    }

    // GET /heartbeat/Gateway – status in čas zadnjega heartbeata ene storitve.
    [HttpGet("{imeStoritve}")]
    public async Task<ActionResult<Heartbeat>> GetOne(string imeStoritve)
    {
        Heartbeat? last = await GetLast(imeStoritve);
        if (last == null)
        {
            return NotFound();
        }
        return last;
    }

    // GET /heartbeat/Gateway/history – zadnjih 100 heartbeatov ene storitve, najnovejši prvi.
    [HttpGet("{imeStoritve}/history")]
    public async Task<List<Heartbeat>> GetHistory(string imeStoritve)
    {
        return await db.Heartbeats
            .Where(h => h.ImeStoritve == imeStoritve)
            .OrderByDescending(h => h.Cas)
            .Take(100)
            .ToListAsync();
    }

    // Zadnji heartbeat storitve; če je prestar, je status DOWN.
    private async Task<Heartbeat?> GetLast(string imeStoritve)
    {
        Heartbeat? last = await db.Heartbeats
            .AsNoTracking()
            .Where(h => h.ImeStoritve == imeStoritve)
            .OrderByDescending(h => h.Cas)
            .FirstOrDefaultAsync();

        if (last != null && last.Cas < DateTime.UtcNow.AddSeconds(-MaxSeconds))
        {
            last.Status = "DOWN";
        }
        return last;
    }
}
