using MicroBooker.Domain;
using MongoDB.Driver;

namespace Reservation.Api.Seeding;

internal static class DemoRestaurantSeeder
{
    private const string DemoOwner = "microbooker-demo-seed";

    // Fictional listings for local development. Addresses identify neighborhoods,
    // not real restaurant premises; 555-01xx numbers are reserved for fiction.
    private static readonly (string Name, string Slug, string Address, int Tables, int Open, int Close)[] Listings =
    [
        ("Olive & Ember", "demo-olive-and-ember", "Downtown Toronto, ON (demo)", 16, 11, 23),
        ("Juniper House", "demo-juniper-house", "Vaughan, ON (demo)", 14, 11, 23),
        ("Copper & Thyme", "demo-copper-and-thyme", "Richmond Hill, ON (demo)", 12, 11, 22),
        ("The Cedar Room", "demo-the-cedar-room", "North York, ON (demo)", 16, 12, 23),
        ("Saffron & Stone", "demo-saffron-and-stone", "Markham, ON (demo)", 14, 11, 23),
        ("Marigold Bistro", "demo-marigold-bistro", "Mississauga, ON (demo)", 10, 10, 22),
    ];

    private static readonly int[] Capacities = [2, 2, 4, 4, 4, 6, 6, 8];

    public static async Task SeedAsync(IMongoDatabase database, ILogger logger)
    {
        var restaurants = database.GetCollection<Restaurant>("restaurants");
        var tables = database.GetCollection<RestaurantTable>("restaurantTables");

        for (var i = 0; i < Listings.Length; i++)
        {
            var listing = Listings[i];
            var restaurantId = Guid.Parse($"d0000000-0000-4000-8000-{i + 1:D12}");

            // Never modify an existing real listing, even if its slug collides.
            var existing = await restaurants.Find(r => r.Slug == listing.Slug).FirstOrDefaultAsync();
            if (existing is not null && (existing.Id != restaurantId || existing.OwnerUserId != DemoOwner))
            {
                logger.LogWarning("Skipping demo restaurant because slug {Slug} is already in use", listing.Slug);
                continue;
            }

            var restaurantFilter = Builders<Restaurant>.Filter.Eq(r => r.Id, restaurantId);
            var restaurantUpdate = Builders<Restaurant>.Update
                .SetOnInsert(r => r.Name, listing.Name)
                .SetOnInsert(r => r.Slug, listing.Slug)
                .SetOnInsert(r => r.Address, listing.Address)
                .SetOnInsert(r => r.Phone, $"416-555-{100 + i:D4}")
                .SetOnInsert(r => r.OwnerUserId, DemoOwner)
                .SetOnInsert(r => r.OperatingHours, Enum.GetValues<DayOfWeek>()
                    .Select(day => new RestaurantOperatingHours
                    {
                        DayOfWeek = day,
                        OpeningTime = new TimeOnly(listing.Open, 0),
                        ClosingTime = new TimeOnly(listing.Close, 0)
                    }).ToList());

            await restaurants.UpdateOneAsync(restaurantFilter, restaurantUpdate,
                new UpdateOptions { IsUpsert = true });

            var saved = await restaurants.Find(restaurantFilter).FirstOrDefaultAsync();
            if (saved?.OwnerUserId != DemoOwner || saved.Slug != listing.Slug)
            {
                logger.LogWarning("Skipping demo tables because restaurant ID {Id} is already in use", restaurantId);
                continue;
            }

            for (var number = 1; number <= listing.Tables; number++)
            {
                var tableId = Guid.Parse($"d1000000-0000-4000-8000-{(i + 1) * 100 + number:D12}");
                var tableFilter = Builders<RestaurantTable>.Filter.Eq(t => t.RestaurantId, restaurantId)
                    & Builders<RestaurantTable>.Filter.Eq(t => t.TableNumber, number);
                var tableUpdate = Builders<RestaurantTable>.Update
                    .SetOnInsert(t => t.Id, tableId)
                    .SetOnInsert(t => t.Capacity, Capacities[(number - 1) % Capacities.Length])
                    .SetOnInsert(t => t.IsActive, true);

                await tables.UpdateOneAsync(tableFilter, tableUpdate,
                    new UpdateOptions { IsUpsert = true });
            }

            logger.LogInformation("Demo restaurant {Name} ready with {Count} seeded table numbers", listing.Name, listing.Tables);
        }
    }
}
