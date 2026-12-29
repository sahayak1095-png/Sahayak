using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Services;

public sealed class PropertyMediaCleanupService(IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<PropertyMediaCleanupService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await CleanupAsync(stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogError(ex, "Property media cleanup failed; it will retry on the next cycle."); }
            await Task.Delay(TimeSpan.FromHours(6), stoppingToken);
        }
    }

    private async Task CleanupAsync(CancellationToken cancellationToken)
    {
        var accountId = configuration["R2_ACCOUNT_ID"];
        var accessKey = configuration["R2_ACCESS_KEY_ID"];
        var secretKey = configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = configuration["R2_BUCKET_NAME"];
        if (new[] { accountId, accessKey, secretKey, bucket }.Any(string.IsNullOrWhiteSpace))
        {
            logger.LogWarning("Property media cleanup skipped because R2 credentials are not configured.");
            return;
        }
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SahayakContext>();
        var cutoff = DateTime.UtcNow.AddHours(-24);
        var candidates = await db.PropertyMediaUploads.Where(x => x.ClaimedAt == null && x.CreatedAt < cutoff)
            .OrderBy(x => x.CreatedAt).Take(250).ToListAsync(cancellationToken);
        if (candidates.Count == 0) return;
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var deleted = 0;
        foreach (var upload in candidates)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var referenced = await db.PropertyListings.AsNoTracking().AnyAsync(p =>
                p.ImagesJson.Contains(upload.PublicUrl) || p.VideosJson.Contains(upload.PublicUrl) || p.AiVisualizationImagesJson.Contains(upload.PublicUrl), cancellationToken);
            if (referenced)
            {
                upload.ClaimedAt = DateTime.UtcNow;
                continue;
            }
            await client.DeleteObjectAsync(new DeleteObjectRequest { BucketName = bucket, Key = upload.ObjectKey }, cancellationToken);
            db.PropertyMediaUploads.Remove(upload);
            deleted++;
        }
        await db.SaveChangesAsync(cancellationToken);
        if (deleted > 0) logger.LogInformation("Removed {Count} abandoned property media uploads from R2.", deleted);
    }
}
