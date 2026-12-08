namespace Karamel.Web.Store.BackendWarmup;

public record EnsureBackendReadyAction(bool ForceCheck = false);
public record BackendReadinessChangedAction(BackendReadinessStatus Status);

public enum BackendReadinessStatus
{
    Idle,
    Checking,
    Ready,
    Unavailable
}
