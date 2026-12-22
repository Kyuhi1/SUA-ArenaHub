using Microsoft.EntityFrameworkCore;
using StatusMonitor;

// Status Monitor – teče v oblaku, sprejema heartbeate storitev in vrača njihovo stanje.
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddSwaggerGen();
builder.Services.AddDbContext<StatusDb>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("StatusDb")));

// Frontend stanje bere neposredno iz brskalnika, z drugega naslova.
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy.AllowAnyOrigin()));

var app = builder.Build();

// ob zagonu ustvari tabelo, če še ne obstaja
using (var scope = app.Services.CreateScope())
{
    StatusDb db = scope.ServiceProvider.GetRequiredService<StatusDb>();
    db.Database.EnsureCreated();
}

app.UseSwagger();
app.UseSwaggerUI(); // /swagger
app.UseCors();
app.MapControllers();

app.Run();
