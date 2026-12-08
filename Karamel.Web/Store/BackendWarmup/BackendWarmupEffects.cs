using Fluxor;
using Karamel.Web.Services;

namespace Karamel.Web.Store.BackendWarmup;

public class BackendWarmupEffects(IBackendWarmupService backendWarmupService)
{
    [EffectMethod]
    public async Task HandleEnsureBackendReadyAction(
        EnsureBackendReadyAction action,
        IDispatcher dispatcher)
    {
        dispatcher.Dispatch(new BackendReadinessChangedAction(BackendReadinessStatus.Checking));

        var isReady = await backendWarmupService.EnsureReadyAsync(action.ForceCheck);
        dispatcher.Dispatch(new BackendReadinessChangedAction(
            isReady ? BackendReadinessStatus.Ready : BackendReadinessStatus.Unavailable));
    }
}
