using Fluxor;
using Karamel.Web.Services;
using Karamel.Web.Store.BackendWarmup;
using Moq;
using Xunit;

namespace Karamel.Web.Tests;

public class BackendWarmupEffectsTests
{
    [Theory]
    [InlineData(true, BackendReadinessStatus.Ready)]
    [InlineData(false, BackendReadinessStatus.Unavailable)]
    public async Task EnsureBackendReady_DispatchesCheckingAndFinalStatus(
        bool serviceResult,
        BackendReadinessStatus expectedStatus)
    {
        var warmupService = new Mock<IBackendWarmupService>();
        warmupService
            .Setup(service => service.EnsureReadyAsync(true))
            .ReturnsAsync(serviceResult);
        var dispatcher = new Mock<IDispatcher>();
        var effects = new BackendWarmupEffects(warmupService.Object);

        await effects.HandleEnsureBackendReadyAction(
            new EnsureBackendReadyAction(ForceCheck: true),
            dispatcher.Object);

        dispatcher.Verify(value => value.Dispatch(
            It.Is<BackendReadinessChangedAction>(action =>
                action.Status == BackendReadinessStatus.Checking)), Times.Once);
        dispatcher.Verify(value => value.Dispatch(
            It.Is<BackendReadinessChangedAction>(action =>
                action.Status == expectedStatus)), Times.Once);
    }
}
