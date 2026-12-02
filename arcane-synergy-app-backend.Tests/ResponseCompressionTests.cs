using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using arcane_synergy_app_backend.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace arcane_synergy_app_backend.Tests;

/// <summary>
/// Runs the real Program.cs pipeline with every request signed in, so
/// endpoints return bodies and compression can be observed end to end.
/// </summary>
public class ResponseCompressionTests : IClassFixture<ResponseCompressionTests.SignedInAppFactory>
{
    private readonly SignedInAppFactory _factory;

    public ResponseCompressionTests(SignedInAppFactory factory) => _factory = factory;

    [Theory]
    [InlineData("br")]
    [InlineData("gzip")]
    public async Task CompressesJsonWhenTheClientAcceptsIt(string encoding)
    {
        await SeedPatientsAsync();
        using var client = _factory.CreateDefaultClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/Patients?pageSize=50");
        request.Headers.AcceptEncoding.Add(new StringWithQualityHeaderValue(encoding));

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new[] { encoding }, response.Content.Headers.ContentEncoding);

        // The body really is compressed: it decompresses to the JSON payload.
        await using var compressed = await response.Content.ReadAsStreamAsync();
        await using Stream decompressed = encoding == "br"
            ? new BrotliStream(compressed, CompressionMode.Decompress)
            : new GZipStream(compressed, CompressionMode.Decompress);
        var json = await new StreamReader(decompressed).ReadToEndAsync();
        Assert.Contains("\"totalCount\"", json);
    }

    [Fact]
    public async Task LeavesTheResponseUncompressedWhenTheClientDoesNotAskForIt()
    {
        await SeedPatientsAsync();
        using var client = _factory.CreateDefaultClient();

        var response = await client.GetAsync("/api/Patients");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(response.Content.Headers.ContentEncoding);
        Assert.Contains("\"totalCount\"", await response.Content.ReadAsStringAsync());
    }

    private async Task SeedPatientsAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ArcaneSynergyContext>();
        if (context.Patients.Any()) return;
        for (var i = 1; i <= 30; i++)
            context.Patients.Add(TestDb.Patient(i, firstName: $"Pat{i:D2}", lastName: "Compressible"));
        await context.SaveChangesAsync();
    }

    public sealed class SignedInAppFactory : StartupTests.AppFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services =>
            {
                services.AddAuthentication(options =>
                    {
                        options.DefaultAuthenticateScheme = SignedInHandler.Scheme;
                        options.DefaultChallengeScheme = SignedInHandler.Scheme;
                    })
                    .AddScheme<AuthenticationSchemeOptions, SignedInHandler>(SignedInHandler.Scheme, _ => { });
                // [Authorize] uses the default policy, which uses the default
                // scheme; point the bearer scheme at the test handler too.
                services.PostConfigure<AuthenticationOptions>(options =>
                    options.DefaultScheme = SignedInHandler.Scheme);
                services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
                    options.ForwardDefault = SignedInHandler.Scheme);
            });
        }
    }

    private sealed class SignedInHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder)
        : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        public const string Scheme = "SignedIn";

        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var identity = new ClaimsIdentity(
                new[] { new Claim(ClaimTypes.Name, TestDb.DefaultUserName) }, Scheme);
            return Task.FromResult(AuthenticateResult.Success(
                new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme)));
        }
    }
}
