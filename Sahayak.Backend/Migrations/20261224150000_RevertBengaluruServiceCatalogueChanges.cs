using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable
namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224150000_RevertBengaluruServiceCatalogueChanges")]
public partial class RevertBengaluruServiceCatalogueChanges : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        DELETE FROM "ServiceItems" i
        USING "ServiceCategories" c,
              (VALUES
            ('Electrical', 'Electrical wiring and fault repair'),
            ('Electrical', 'Switch, socket and plug replacement'),
            ('Electrical', 'Fan installation and repair'),
            ('Electrical', 'Light and LED fixture installation'),
            ('Electrical', 'Inverter and UPS installation/service'),
            ('Electrical', 'MCB, fuse and distribution board repair'),
            ('Electrical', 'Doorbell and exhaust fan installation'),
            ('Plumbing', 'Tap and faucet repair/replacement'),
            ('Plumbing', 'Pipe leakage detection and repair'),
            ('Plumbing', 'Wash basin and sink installation'),
            ('Plumbing', 'Toilet flush and cistern repair'),
            ('Plumbing', 'Bathroom fittings installation'),
            ('Plumbing', 'Water motor and pump repair'),
            ('Plumbing', 'Drain and blockage cleaning'),
            ('Plumbing', 'Water tank pipe connection repair'),
            ('AC & Appliance Repair', 'Air conditioner servicing'),
            ('AC & Appliance Repair', 'AC installation and uninstallation'),
            ('AC & Appliance Repair', 'Refrigerator repair'),
            ('AC & Appliance Repair', 'Washing machine repair'),
            ('AC & Appliance Repair', 'Microwave oven repair'),
            ('AC & Appliance Repair', 'Geyser and water heater repair'),
            ('AC & Appliance Repair', 'Kitchen appliance repair'),
            ('Home Cleaning', 'Full home deep cleaning'),
            ('Home Cleaning', 'Regular home cleaning'),
            ('Home Cleaning', 'Kitchen deep cleaning'),
            ('Home Cleaning', 'Bathroom and toilet cleaning'),
            ('Home Cleaning', 'Sofa and carpet cleaning'),
            ('Home Cleaning', 'Move-in and move-out cleaning'),
            ('Home Cleaning', 'Window and balcony cleaning'),
            ('Home Cleaning', 'Water tank cleaning'),
            ('Carpentry', 'Furniture repair and polishing'),
            ('Carpentry', 'Door and window repair'),
            ('Carpentry', 'Door lock and handle installation'),
            ('Carpentry', 'Wardrobe and cabinet repair'),
            ('Carpentry', 'Bed and cot assembly/repair'),
            ('Carpentry', 'Curtain rod and shelf installation'),
            ('Carpentry', 'Modular kitchen cabinet repair'),
            ('Carpentry', 'Custom furniture work'),
            ('Painting & Home Maintenance', 'Interior house painting'),
            ('Painting & Home Maintenance', 'Exterior house painting'),
            ('Painting & Home Maintenance', 'Wall touch-up and repainting'),
            ('Painting & Home Maintenance', 'Waterproofing and seepage repair'),
            ('Painting & Home Maintenance', 'Wall putty and plaster repair'),
            ('Painting & Home Maintenance', 'Grill and gate painting'),
            ('Painting & Home Maintenance', 'Small renovation and maintenance'),
            ('Vehicle Care', 'Car wash at home'),
            ('Vehicle Care', 'Bike wash at home'),
            ('Vehicle Care', 'Car interior cleaning and detailing'),
            ('Vehicle Care', 'Vehicle servicing appointment assistance'),
            ('Vehicle Care', 'Battery jump-start and replacement assistance'),
            ('Vehicle Care', 'Puncture and tyre repair assistance'),
            ('Vehicle Care', 'Roadside breakdown assistance'),
            ('Vehicle Care', 'Vehicle pickup and drop for service'),
            ('Gardening', 'Garden maintenance and cleanup'),
            ('Gardening', 'Lawn mowing and trimming'),
            ('Gardening', 'Plant watering and care'),
            ('Gardening', 'Terrace and balcony garden setup'),
            ('Gardening', 'Plant and sapling supply'),
            ('Gardening', 'Tree and hedge pruning'),
            ('Gardening', 'Potted plant repotting'),
            ('Gardening', 'Organic compost and soil preparation'),
            ('Education & Personal Assistance', 'Home tuition for school students'),
            ('Education & Personal Assistance', 'Spoken English and language tutoring'),
            ('Education & Personal Assistance', 'Computer basics and digital skills training'),
            ('Education & Personal Assistance', 'Exam preparation and study support'),
            ('Education & Personal Assistance', 'Elderly companionship and daily assistance'),
            ('Education & Personal Assistance', 'Doctor appointment accompaniment'),
            ('Education & Personal Assistance', 'Form filling and documentation assistance'),
            ('Education & Personal Assistance', 'Errands and local pickup/drop assistance'),
            ('Moving & Shifting', 'Local house shifting'),
            ('Moving & Shifting', 'Intercity and outstation relocation'),
            ('Moving & Shifting', 'Packing and unpacking assistance'),
            ('Moving & Shifting', 'Furniture dismantling and reassembly'),
            ('Moving & Shifting', 'Office relocation'),
            ('Moving & Shifting', 'Vehicle transport coordination'),
            ('Moving & Shifting', 'Loading and unloading labour'),
            ('Moving & Shifting', 'Mini truck and goods vehicle booking')
              ) AS v("CategoryName", "ItemName")
        WHERE i."CategoryId" = c."Id"
          AND LOWER(TRIM(c."Name")) = LOWER(TRIM(v."CategoryName"))
          AND LOWER(TRIM(i."Name")) = LOWER(TRIM(v."ItemName"));

        DELETE FROM "ServiceItems" i
        USING "ServiceCategories" c,
              (VALUES
            ('PG & Co-living Help', 'PG and hostel search assistance'),
            ('PG & Co-living Help', 'Co-living accommodation search'),
            ('PG & Co-living Help', 'Roommate and flatmate search'),
            ('PG & Co-living Help', 'Move-in assistance for PG tenants'),
            ('Food & Tiffin Services', 'Daily tiffin subscription'),
            ('Food & Tiffin Services', 'Weekly and monthly meal plans'),
            ('Food & Tiffin Services', 'Home-style meal delivery'),
            ('Food & Tiffin Services', 'Office lunch subscription'),
            ('Food & Tiffin Services', 'Home cook arrangement'),
            ('Cabs & Vehicle Rentals', 'Local cab booking assistance'),
            ('Cabs & Vehicle Rentals', 'Airport pickup and drop'),
            ('Cabs & Vehicle Rentals', 'Outstation cab booking'),
            ('Cabs & Vehicle Rentals', 'Self-drive car rental assistance'),
            ('Cabs & Vehicle Rentals', 'Bike and scooter rental assistance')
              ) AS v("CategoryName", "ItemName")
        WHERE i."CategoryId" = c."Id"
          AND LOWER(TRIM(c."Name")) = LOWER(TRIM(v."CategoryName"))
          AND LOWER(TRIM(i."Name")) = LOWER(TRIM(v."ItemName"));

        DELETE FROM "ServiceCategories" c
        WHERE c."Name" IN ('PG & Co-living Help', 'Food & Tiffin Services', 'Cabs & Vehicle Rentals')
          AND NOT EXISTS (
              SELECT 1 FROM "ServiceItems" i WHERE i."CategoryId" = c."Id"
          );
        """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // This rollback intentionally does not recreate catalogue rows removed by Up.
    }
}
