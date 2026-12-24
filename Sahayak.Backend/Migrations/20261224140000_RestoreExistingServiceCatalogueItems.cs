using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable
namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224140000_RestoreExistingServiceCatalogueItems")]
public partial class RestoreExistingServiceCatalogueItems : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        INSERT INTO "ServiceItems" ("Name", "CategoryId", "CreatedAt")
        SELECT v."ItemName", c."Id", NOW()
        FROM (VALUES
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
        INNER JOIN "ServiceCategories" c
            ON LOWER(TRIM(c."Name")) = LOWER(TRIM(v."CategoryName"))
        WHERE NOT EXISTS (
            SELECT 1
            FROM "ServiceItems" i
            WHERE i."CategoryId" = c."Id"
              AND LOWER(TRIM(i."Name")) = LOWER(TRIM(v."ItemName"))
        );
        """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        DELETE FROM "ServiceItems" i
        USING "ServiceCategories" c
        WHERE i."CategoryId" = c."Id"
          AND (
              (c."Name" = 'Electrical' AND i."Name" IN (
                  'Electrical wiring and fault repair',
                  'Switch, socket and plug replacement',
                  'Fan installation and repair',
                  'Light and LED fixture installation',
                  'Inverter and UPS installation/service',
                  'MCB, fuse and distribution board repair',
                  'Doorbell and exhaust fan installation'
              ))
              OR (c."Name" = 'Plumbing' AND i."Name" IN (
                  'Tap and faucet repair/replacement',
                  'Pipe leakage detection and repair',
                  'Wash basin and sink installation',
                  'Toilet flush and cistern repair',
                  'Bathroom fittings installation',
                  'Water motor and pump repair',
                  'Drain and blockage cleaning',
                  'Water tank pipe connection repair'
              ))
              OR (c."Name" = 'AC & Appliance Repair' AND i."Name" IN (
                  'Air conditioner servicing',
                  'AC installation and uninstallation',
                  'Refrigerator repair',
                  'Washing machine repair',
                  'Microwave oven repair',
                  'Geyser and water heater repair',
                  'Kitchen appliance repair'
              ))
              OR (c."Name" = 'Home Cleaning' AND i."Name" IN (
                  'Full home deep cleaning',
                  'Regular home cleaning',
                  'Kitchen deep cleaning',
                  'Bathroom and toilet cleaning',
                  'Sofa and carpet cleaning',
                  'Move-in and move-out cleaning',
                  'Window and balcony cleaning',
                  'Water tank cleaning'
              ))
              OR (c."Name" = 'Carpentry' AND i."Name" IN (
                  'Furniture repair and polishing',
                  'Door and window repair',
                  'Door lock and handle installation',
                  'Wardrobe and cabinet repair',
                  'Bed and cot assembly/repair',
                  'Curtain rod and shelf installation',
                  'Modular kitchen cabinet repair',
                  'Custom furniture work'
              ))
              OR (c."Name" = 'Painting & Home Maintenance' AND i."Name" IN (
                  'Interior house painting',
                  'Exterior house painting',
                  'Wall touch-up and repainting',
                  'Waterproofing and seepage repair',
                  'Wall putty and plaster repair',
                  'Grill and gate painting',
                  'Small renovation and maintenance'
              ))
              OR (c."Name" = 'Vehicle Care' AND i."Name" IN (
                  'Car wash at home',
                  'Bike wash at home',
                  'Car interior cleaning and detailing',
                  'Vehicle servicing appointment assistance',
                  'Battery jump-start and replacement assistance',
                  'Puncture and tyre repair assistance',
                  'Roadside breakdown assistance',
                  'Vehicle pickup and drop for service'
              ))
              OR (c."Name" = 'Gardening' AND i."Name" IN (
                  'Garden maintenance and cleanup',
                  'Lawn mowing and trimming',
                  'Plant watering and care',
                  'Terrace and balcony garden setup',
                  'Plant and sapling supply',
                  'Tree and hedge pruning',
                  'Potted plant repotting',
                  'Organic compost and soil preparation'
              ))
              OR (c."Name" = 'Education & Personal Assistance' AND i."Name" IN (
                  'Home tuition for school students',
                  'Spoken English and language tutoring',
                  'Computer basics and digital skills training',
                  'Exam preparation and study support',
                  'Elderly companionship and daily assistance',
                  'Doctor appointment accompaniment',
                  'Form filling and documentation assistance',
                  'Errands and local pickup/drop assistance'
              ))
              OR (c."Name" = 'Moving & Shifting' AND i."Name" IN (
                  'Local house shifting',
                  'Intercity and outstation relocation',
                  'Packing and unpacking assistance',
                  'Furniture dismantling and reassembly',
                  'Office relocation',
                  'Vehicle transport coordination',
                  'Loading and unloading labour',
                  'Mini truck and goods vehicle booking'
              ))
          );
        """);
    }
}
