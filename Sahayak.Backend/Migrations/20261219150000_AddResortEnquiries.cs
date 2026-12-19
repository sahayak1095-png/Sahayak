using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261219150000_AddResortEnquiries")]
public partial class AddResortEnquiries : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ResortEnquiries",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ReferenceId = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                ResortListingId = table.Column<int>(type: "integer", nullable: false),
                ResortName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CheckIn = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                CheckOut = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                Adults = table.Column<int>(type: "integer", nullable: false),
                Children = table.Column<int>(type: "integer", nullable: false),
                Rooms = table.Column<int>(type: "integer", nullable: false),
                RoomPreference = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                Budget = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Message = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: false),
                Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_ResortEnquiries", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_ResortEnquiries_ReferenceId", table: "ResortEnquiries", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ResortEnquiries_CreatedAt", table: "ResortEnquiries", column: "CreatedAt");
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "ResortEnquiries");
}
