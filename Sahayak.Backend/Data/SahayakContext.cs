using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Data;

public class SahayakContext : DbContext
{
    public SahayakContext(DbContextOptions<SahayakContext> options) : base(options) { }
    public DbSet<ServiceCategory> ServiceCategories { get; set; }
    public DbSet<ServiceItem> ServiceItems { get; set; }
    public DbSet<AreaCoordinate> AreaCoordinates { get; set; }
    public DbSet<ServiceRequest> ServiceRequests { get; set; }
    public DbSet<AdminUser> AdminUsers { get; set; }
    public DbSet<ServiceLog> ServiceLogs { get; set; }
    public DbSet<MarketplaceUser> MarketplaceUsers { get; set; }
    public DbSet<MarketplaceUserRole> MarketplaceUserRoles { get; set; }
    public DbSet<ServiceProviderProfile> ServiceProviderProfiles { get; set; }
    public DbSet<PropertyListing> PropertyListings { get; set; }
    public DbSet<PropertyEnquiry> PropertyEnquiries { get; set; }
    public DbSet<PropertyVisit> PropertyVisits { get; set; }
    public DbSet<AdminActivityLog> AdminActivityLogs { get; set; }
    public DbSet<MarketplaceNotification> MarketplaceNotifications { get; set; }
    public DbSet<ProviderReview> ProviderReviews { get; set; }
    public DbSet<SavedMarketplaceFavorite> SavedMarketplaceFavorites { get; set; }
    public DbSet<ServicePayment> ServicePayments { get; set; }
    public DbSet<LandBuyerRequirement> LandBuyerRequirements { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<ServiceCategory>().HasMany(c => c.Items).WithOne(i => i.Category)
            .HasForeignKey(i => i.CategoryId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<AreaCoordinate>().Property(a => a.Latitude).HasPrecision(18, 6);
        modelBuilder.Entity<AreaCoordinate>().Property(a => a.Longitude).HasPrecision(18, 6);
        modelBuilder.Entity<ServiceRequest>().Property(s => s.Latitude).HasPrecision(18, 6);
        modelBuilder.Entity<ServiceRequest>().Property(s => s.Longitude).HasPrecision(18, 6);
        modelBuilder.Entity<ServiceRequest>().HasIndex(s => s.ReferenceId).IsUnique();
        modelBuilder.Entity<MarketplaceUser>().HasIndex(x => x.FirebaseUid).IsUnique();
        modelBuilder.Entity<MarketplaceUserRole>().HasIndex(x => new { x.UserId, x.Role }).IsUnique();
        modelBuilder.Entity<MarketplaceUserRole>().HasOne(x => x.User).WithMany(x => x.Roles)
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ServiceProviderProfile>().HasIndex(x => x.FirebaseUid).IsUnique();
        modelBuilder.Entity<PropertyListing>().HasIndex(x => x.ReferenceId).IsUnique();
        modelBuilder.Entity<PropertyListing>().HasIndex(x => new { x.Status, x.City, x.PropertyType, x.ListingType });
        modelBuilder.Entity<PropertyListing>().Property(x => x.Price).HasPrecision(18, 2);
        modelBuilder.Entity<PropertyListing>().Property(x => x.LandArea).HasPrecision(18, 3);
        modelBuilder.Entity<PropertyEnquiry>().HasOne(x => x.PropertyListing).WithMany()
            .HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PropertyVisit>().HasOne(x => x.PropertyListing).WithMany()
            .HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<AdminActivityLog>().HasIndex(x => x.CreatedAt);
        modelBuilder.Entity<MarketplaceNotification>().HasIndex(x => new { x.RecipientFirebaseUid, x.CreatedAt });
        modelBuilder.Entity<ProviderReview>().HasIndex(x => x.ServiceRequestId).IsUnique();
        modelBuilder.Entity<ProviderReview>().HasIndex(x => new { x.ProviderFirebaseUid, x.CreatedAt });
        modelBuilder.Entity<ProviderReview>().HasOne<ServiceRequest>().WithMany().HasForeignKey(x => x.ServiceRequestId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<SavedMarketplaceFavorite>().HasIndex(x => new { x.FirebaseUid, x.ItemType, x.ItemId }).IsUnique();
        modelBuilder.Entity<ServicePayment>().Property(x => x.Amount).HasPrecision(18, 2);
        modelBuilder.Entity<ServicePayment>().HasIndex(x => x.ServiceRequestId).IsUnique();
        modelBuilder.Entity<ServicePayment>().HasIndex(x => new { x.Status, x.UpdatedAt });
        modelBuilder.Entity<LandBuyerRequirement>().HasIndex(x => new { x.Status, x.CreatedAt });
        modelBuilder.Entity<ServicePayment>().HasOne<ServiceRequest>().WithMany().HasForeignKey(x => x.ServiceRequestId).OnDelete(DeleteBehavior.Cascade);
    }
}