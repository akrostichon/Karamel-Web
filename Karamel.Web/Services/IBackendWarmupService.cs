namespace Karamel.Web.Services;

/// <summary>
/// Checks backend availability, sharing an in-flight warmup between callers.
/// </summary>
public interface IBackendWarmupService
{
    /// <summary>
    /// Polls the backend until it is ready or the warmup limit expires.
    /// </summary>
    /// <param name="forceCheck">Checks again even if this service previously observed readiness.</param>
    /// <returns><see langword="true"/> when the backend responds successfully; otherwise, <see langword="false"/>.</returns>
    Task<bool> EnsureReadyAsync(bool forceCheck = false);

    /// <summary>
    /// Starts or joins warmup without requiring a caller to wait for the result.
    /// Failures are logged by the service.
    /// </summary>
    Task WarmupInBackgroundAsync();
}
