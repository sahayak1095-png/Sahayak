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
    public DbSet<PropertyFavorite> PropertyFavorites { get; set; }
    public DbSet<PropertyMediaUpload> PropertyMediaUploads { get; set; }
    public DbSet<PropertyEnquiry> PropertyEnquiries { get; set; }
    public DbSet<PropertyVisit> PropertyVisits { get; set; }
    public DbSet<PropertyPayment> PropertyPayments { get; set; }
    public DbSet<AdminActivityLog> AdminActivityLogs { get; set; }
    public DbSet<LandBuyerRequirement> LandBuyerRequirements { get; set; }
    public DbSet<AdminNotification> AdminNotifications { get; set; }
    public DbSet<LiveUpdate> LiveUpdates { get; set; }
    public DbSet<VisitorCheckIn> VisitorCheckIns { get; set; }
    public DbSet<ResortListing> ResortListings { get; set; }
    public DbSet<ResortAccommodationUnit> ResortAccommodationUnits { get; set; }
    public DbSet<EventEnquiry> EventEnquiries { get; set; }
    public DbSet<ResortEnquiry> ResortEnquiries { get; set; }
    public DbSet<ResortBooking> ResortBookings { get; set; }
    public DbSet<ResortPaymentSettings> ResortPaymentSettings { get; set; }
    public DbSet<ActivityListing> ActivityListings { get; set; }
    public DbSet<ActivityBooking> ActivityBookings { get; set; }
    public DbSet<FamousPlace> FamousPlaces { get; set; }
    public DbSet<MatrimonyProfile> MatrimonyProfiles { get; set; }
    public DbSet<MatrimonyInterest> MatrimonyInterests { get; set; }
    public DbSet<MatrimonySubscription> MatrimonySubscriptions { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<FamousPlace>().HasIndex(x => new { x.Status, x.SortOrder });
        modelBuilder.Entity<MatrimonyProfile>().HasIndex(x => x.FirebaseUid).IsUnique();
        modelBuilder.Entity<MatrimonyProfile>().HasIndex(x => new { x.VerificationStatus, x.Status, x.City });
        modelBuilder.Entity<MatrimonyInterest>().HasIndex(x => new { x.SenderFirebaseUid, x.ReceiverProfileId }).IsUnique();
        modelBuilder.Entity<MatrimonyInterest>().HasIndex(x => new { x.ReceiverProfileId, x.Status });
        modelBuilder.Entity<MatrimonySubscription>().HasIndex(x => new { x.FirebaseUid, x.Status, x.ExpiresAt });
        modelBuilder.Entity<MatrimonySubscription>().HasIndex(x => x.UpiTransactionReference).IsUnique();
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
        modelBuilder.Entity<PropertyMediaUpload>().HasIndex(x => new { x.ClaimedAt, x.CreatedAt });
        modelBuilder.Entity<PropertyMediaUpload>().HasIndex(x => x.ObjectKey).IsUnique();
        modelBuilder.Entity<PropertyFavorite>().HasIndex(x => new { x.FirebaseUid, x.PropertyListingId }).IsUnique();
        modelBuilder.Entity<PropertyFavorite>().HasOne(x => x.PropertyListing).WithMany().HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PropertyListing>().HasIndex(x => x.IdempotencyKey).IsUnique().HasFilter("\"IdempotencyKey\" IS NOT NULL");
        modelBuilder.Entity<PropertyListing>().HasIndex(x => new { x.Status, x.City, x.PropertyType, x.ListingType });
        modelBuilder.Entity<PropertyListing>().Property(x => x.Price).HasPrecision(18, 2);
        modelBuilder.Entity<PropertyListing>().Property(x => x.LandArea).HasPrecision(18, 3);
        modelBuilder.Entity<PropertyEnquiry>().HasOne(x => x.PropertyListing).WithMany()
            .HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PropertyVisit>().HasOne(x => x.PropertyListing).WithMany()
            .HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PropertyPayment>().Property(x => x.Amount).HasPrecision(18, 2);
        modelBuilder.Entity<PropertyPayment>().HasIndex(x => new { x.PropertyListingId, x.CustomerFirebaseUid, x.Purpose, x.Status });
        modelBuilder.Entity<PropertyPayment>().HasIndex(x => x.PropertyVisitId);
        modelBuilder.Entity<PropertyPayment>().HasIndex(x => x.IdempotencyKey).IsUnique().HasFilter("\"IdempotencyKey\" IS NOT NULL");
        modelBuilder.Entity<PropertyPayment>().HasOne(x => x.PropertyListing).WithMany()
            .HasForeignKey(x => x.PropertyListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PropertyPayment>().HasOne(x => x.PropertyVisit).WithMany()
            .HasForeignKey(x => x.PropertyVisitId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<AdminActivityLog>().HasIndex(x => x.CreatedAt);
        modelBuilder.Entity<LandBuyerRequirement>().HasIndex(x => x.ReferenceId).IsUnique();
        modelBuilder.Entity<LandBuyerRequirement>().HasIndex(x => x.IdempotencyKey).IsUnique().HasFilter("\"IdempotencyKey\" IS NOT NULL");
        modelBuilder.Entity<LandBuyerRequirement>().Property(x => x.LandType).HasColumnName("PropertyType");
        modelBuilder.Entity<LandBuyerRequirement>().Property(x => x.LandArea).HasColumnName("PropertySize");
        modelBuilder.Entity<LandBuyerRequirement>().Property(x => x.Notes).HasColumnName("AdditionalRequirements");
        modelBuilder.Entity<LandBuyerRequirement>().HasIndex(x => new { x.Status, x.CreatedAt });
        modelBuilder.Entity<AdminNotification>().HasIndex(x => new { x.IsRead, x.CreatedAt });
        modelBuilder.Entity<LiveUpdate>().HasIndex(x => new { x.IsPublished, x.PublishedAt });
        modelBuilder.Entity<VisitorCheckIn>().HasIndex(x => x.CreatedAt);
        modelBuilder.Entity<ResortListing>().HasIndex(x => x.ReferenceId).IsUnique();
        modelBuilder.Entity<ResortListing>().HasIndex(x => new { x.Status, x.City, x.AccommodationType });
        modelBuilder.Entity<ResortListing>().HasMany(x => x.Units).WithOne(x => x.ResortListing)
            .HasForeignKey(x => x.ResortListingId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ResortAccommodationUnit>().Property(x => x.BasePricePerNight).HasPrecision(18, 2);
        modelBuilder.Entity<ResortEnquiry>().HasIndex(x => x.ReferenceId).IsUnique();
        modelBuilder.Entity<ResortEnquiry>().HasIndex(x => x.CreatedAt);
        modelBuilder.Entity<ResortListing>().Property(x => x.AdvancePercentage).HasPrecision(5, 2);
        modelBuilder.Entity<ResortPaymentSettings>().Property(x => x.Id).ValueGeneratedNever();
        modelBuilder.Entity<ResortBooking>().HasIndex(x => x.ReferenceId).IsUnique();
        modelBuilder.Entity<ResortBooking>().HasIndex(x => new { x.FirebaseUid, x.CreatedAt });
        modelBuilder.Entity<ResortBooking>().HasIndex(x => new { x.AccommodationUnitId, x.CheckIn, x.CheckOut });
        modelBuilder.Entity<ResortBooking>().Property(x => x.UnitPricePerNight).HasPrecision(18, 2);
        modelBuilder.Entity<ResortBooking>().Property(x => x.TotalAmount).HasPrecision(18, 2);
        modelBuilder.Entity<ResortBooking>().Property(x => x.AdvancePercentageSnapshot).HasPrecision(5, 2);
        modelBuilder.Entity<ResortBooking>().Property(x => x.AdvanceAmount).HasPrecision(18, 2);
        modelBuilder.Entity<ResortBooking>().Property(x => x.BalanceAmount).HasPrecision(18, 2);
    }
}