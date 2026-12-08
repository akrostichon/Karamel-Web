using Fluxor;

namespace Karamel.Web.Store.BackendWarmup;

public static class BackendWarmupReducers
{
    [ReducerMethod]
    public static BackendWarmupState ReduceBackendReadinessChangedAction(
        BackendWarmupState state,
        BackendReadinessChangedAction action) =>
        state with { Status = action.Status };
}
