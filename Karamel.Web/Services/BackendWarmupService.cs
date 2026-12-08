namespace Karamel.Web.Services;

/// <summary>
/// Coordinates a shared backend health-check loop for the current client scope.
/// </summary>
public sealed class BackendWarmupService : IBackendWarmupService, IDisposable
{
    /// <summary>
    /// The maximum time spent polling before the backend is considered unavailable.
    /// </summary>
    public static readonly TimeSpan MaximumWarmupDuration = TimeSpan.FromSeconds(120);
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(3);
    private static readonly TimeSpan RequestTimeout = TimeSpan.FromSeconds(15);

    private readonly HttpClient _httpClient;
    private readonly ILogger<BackendWarmupService> _logger;
    private readonly CancellationTokenSource _lifetimeCancellation = new();
    private readonly object _sync = new();
    private Task<bool>? _warmupTask;
    private bool _isReady;
    private bool _disposed;

    /// <summary>
    /// Creates a warmup service using the configured backend client and logger.
    /// </summary>
    public BackendWarmupService(HttpClient httpClient, ILogger<BackendWarmupService> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
    }

    /// <inheritdoc />
    public Task<bool> EnsureReadyAsync(bool forceCheck = false)
    {
        lock (_sync)
        {
            ObjectDisposedException.ThrowIf(_disposed, this);

            if (_isReady && !forceCheck)
            {
                return Task.FromResult(true);
            }

            if (_warmupTask is { IsCompleted: false })
            {
                return _warmupTask;
            }

            _isReady = false;
            _warmupTask = WarmupUntilReadyAsync(_lifetimeCancellation.Token);
            return _warmupTask;
        }
    }

    /// <inheritdoc />
    public async Task WarmupInBackgroundAsync()
    {
        try
        {
            await EnsureReadyAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Background backend warm-up failed");
        }
    }

    private async Task<bool> WarmupUntilReadyAsync(CancellationToken lifetimeToken)
    {
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(lifetimeToken);
        deadline.CancelAfter(MaximumWarmupDuration);

        while (!deadline.IsCancellationRequested)
        {
            if (await CheckHealthAsync(deadline.Token))
            {
                lock (_sync)
                {
                    _isReady = true;
                }

                return true;
            }

            try
            {
                await Task.Delay(PollInterval, deadline.Token);
            }
            catch (OperationCanceledException) when (deadline.IsCancellationRequested)
            {
                break;
            }
        }

        return false;
    }

    private async Task<bool> CheckHealthAsync(CancellationToken warmupToken)
    {
        using var requestTimeout = CancellationTokenSource.CreateLinkedTokenSource(warmupToken);
        requestTimeout.CancelAfter(RequestTimeout);

        try
        {
            using var response = await _httpClient.GetAsync(
                "/health",
                HttpCompletionOption.ResponseHeadersRead,
                requestTimeout.Token);
            return response.IsSuccessStatusCode;
        }
        catch (HttpRequestException)
        {
            return false;
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }

    /// <summary>
    /// Cancels any active health checks and releases the service's lifetime token.
    /// </summary>
    public void Dispose()
    {
        lock (_sync)
        {
            if (_disposed)
            {
                return;
            }

            _disposed = true;
        }

        _lifetimeCancellation.Cancel();
        _lifetimeCancellation.Dispose();
    }
}
