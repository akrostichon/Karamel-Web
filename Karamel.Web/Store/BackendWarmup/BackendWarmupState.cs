using Fluxor;

namespace Karamel.Web.Store.BackendWarmup;

[FeatureState]
public record BackendWarmupState
{
    public BackendReadinessStatus Status { get; init; }
}
