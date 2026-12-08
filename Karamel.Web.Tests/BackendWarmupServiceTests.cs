using Bunit;
using Karamel.Web.Components;
using Karamel.Web.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Moq.Protected;
using System.Net;
using Xunit;

namespace Karamel.Web.Tests;

public class BackendWarmupServiceTests : BunitContext
{
    [Fact]
    public async Task EnsureReadyAsync_RetriesAfterAnUnsuccessfulHealthCheck()
    {
        var callCount = 0;
        var handler = new Mock<HttpMessageHandler>();
        handler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>())
            .Returns(() =>
            {
                callCount++;
                if (callCount == 1)
                {
                    return Task.FromException<HttpResponseMessage>(new TaskCanceledException("Health check timed out"));
                }

                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
            });

        using var service = new BackendWarmupService(
            new HttpClient(handler.Object) { BaseAddress = new Uri("https://example.test") },
            NullLogger<BackendWarmupService>.Instance);

        var ready = await service.EnsureReadyAsync();

        Assert.True(ready);
        Assert.Equal(2, callCount);
        Assert.True(await service.EnsureReadyAsync());
        Assert.Equal(2, callCount);
        Assert.True(await service.EnsureReadyAsync(forceCheck: true));
        Assert.Equal(3, callCount);
    }

    [Fact]
    public async Task BackendWarmup_DoesNotRenderAnUnreachableBanner()
    {
        var callCount = 0;
        var handler = new Mock<HttpMessageHandler>();
        handler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>())
            .Returns(() =>
            {
                callCount++;
                var statusCode = callCount == 1 ? HttpStatusCode.ServiceUnavailable : HttpStatusCode.OK;
                return Task.FromResult(new HttpResponseMessage(statusCode));
            });

        var service = new BackendWarmupService(
            new HttpClient(handler.Object) { BaseAddress = new Uri("https://example.test") },
            NullLogger<BackendWarmupService>.Instance);
        Services.AddSingleton<IBackendWarmupService>(service);

        var cut = Render<BackendWarmup>();
        Assert.Empty(cut.Markup);

        Assert.True(await service.EnsureReadyAsync());
        Assert.Empty(cut.Markup);
        Assert.Equal(2, callCount);
    }
}
