using MicroBooker.Application;
using MicroBooker.Domain;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace MicroBooker.UnitTests;

public class ReservationServiceTests
{
    private const string CustomerId = "test-customer";
    private readonly Mock<ILockService> _lock = new();
    private readonly Mock<IEventPublisher> _publisher = new();
    private readonly Mock<IReservationRepository> _reservations = new();
    private readonly Mock<IRestaurantTableRepository> _tables = new();
    private readonly Mock<IRestaurantRepository> _restaurants = new();
    private readonly ReservationService _service;
    private readonly ReservationRequestDto _request;
    private readonly RestaurantTable _table;
    private readonly Restaurant _restaurant;

    // xUnit creates a new instance for each test. Start from a valid booking,
    // then change only the condition that the individual test is examining.
    public ReservationServiceTests()
    {
        _restaurant = new Restaurant
        {
            Id = Guid.NewGuid(),
            Name = "Test restaurant",
            OperatingHours = Enum.GetValues<DayOfWeek>()
                .Select(day => new RestaurantOperatingHours
                {
                    DayOfWeek = day,
                    OpeningTime = new TimeOnly(10, 0),
                    ClosingTime = new TimeOnly(22, 0)
                }).ToList()
        };

        _table = new RestaurantTable
        {
            Id = Guid.NewGuid(),
            RestaurantId = _restaurant.Id,
            TableNumber = 1,
            Capacity = 4,
            IsActive = true
        };

        _request = new ReservationRequestDto
        {
            RestaurantId = _restaurant.Id,
            TableId = _table.Id,
            PartySize = 4,
            TimeSlot = FutureSlot(18, 0)
        };

        _tables.Setup(x => x.GetByIdAsync(_table.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(_table);
        _restaurants.Setup(x => x.GetByIdAsync(_restaurant.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(_restaurant);
        _lock.Setup(x => x.AcquireLockAsync(
                It.IsAny<Guid>(), It.IsAny<DateTimeOffset>(), It.IsAny<TimeSpan>()))
            .ReturnsAsync(true);
        _reservations.Setup(x => x.TryCreateAsync(
                It.IsAny<Reservation>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _publisher.Setup(x => x.PublishReservationCreatedAsync(
                It.IsAny<Reservation>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        _service = new ReservationService(
            _lock.Object,
            _publisher.Object,
            _reservations.Object,
            _tables.Object,
            _restaurants.Object,
            NullLogger<ReservationService>.Instance);
    }

    // Always use a future date, independent of the day on which CI runs.
    private static DateTimeOffset FutureSlot(int hour, int minute)
    {
        var tomorrow = DateTime.UtcNow.Date.AddDays(2);
        return new DateTimeOffset(tomorrow.AddHours(hour).AddMinutes(minute), TimeSpan.Zero);
    }

    [Fact]
    public async Task BookTableAsync_WhenRequestIsValid_SavesPendingReservationAndPublishesEvent()
    {
        // Arrange: use the valid request and dependencies created above.
        Reservation? saved = null;
        using var cancellation = new CancellationTokenSource();
        _reservations.Setup(x => x.TryCreateAsync(
                It.IsAny<Reservation>(), cancellation.Token))
            .Callback<Reservation, CancellationToken>((reservation, _) => saved = reservation)
            .ReturnsAsync(true);

        // Act
        var result = await _service.BookTableAsync(_request, CustomerId, cancellation.Token);

        // Assert: check the returned business result.
        Assert.True(result.IsSuccess);
        Assert.Equal(BookingFailureReason.None, result.FailureReason);
        var reservation = Assert.IsType<Reservation>(result.Reservation);
        Assert.NotEqual(Guid.Empty, reservation.Id);
        Assert.Equal(CustomerId, reservation.CustomerId);
        Assert.Equal(_request.RestaurantId, reservation.RestaurantId);
        Assert.Equal(_request.TableId, reservation.TableId);
        Assert.Equal(_request.PartySize, reservation.PartySize);
        Assert.Equal(_request.TimeSlot.ToUniversalTime().ToString("O"), reservation.TimeSlot);
        Assert.Equal(ReservationStatus.Pending, reservation.Status);
        Assert.Same(saved, reservation);

        // Verify: check the expected calls to external dependencies.
        _lock.Verify(x => x.AcquireLockAsync(
            _request.TableId, _request.TimeSlot, TimeSpan.FromSeconds(30)), Times.Once);
        _reservations.Verify(x => x.TryCreateAsync(reservation, cancellation.Token), Times.Once);
        _publisher.Verify(x => x.PublishReservationCreatedAsync(reservation, cancellation.Token), Times.Once);
    }

    [Fact]
    public async Task BookTableAsync_WhenTableDoesNotExist_ReturnsTableNotFound()
    {
        // Arrange
        _tables.Setup(x => x.GetByIdAsync(_table.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RestaurantTable?)null);

        // Act
        var result = await _service.BookTableAsync(_request, CustomerId);

        // Assert
        AssertRejectedBeforeLock(result, BookingFailureReason.TableNotFound);
    }

    [Fact]
    public async Task BookTableAsync_WhenTableBelongsToAnotherRestaurant_RejectsRequest()
    {
        _table.RestaurantId = Guid.NewGuid();

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertRejectedBeforeLock(result, BookingFailureReason.TableDoesNotBelongToRestaurant);
    }

    [Fact]
    public async Task BookTableAsync_WhenTableIsInactive_RejectsRequest()
    {
        _table.IsActive = false;

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertRejectedBeforeLock(result, BookingFailureReason.TableInactive);
    }

    [Fact]
    public async Task BookTableAsync_WhenPartyExceedsCapacity_ReturnsPartyTooLarge()
    {
        // Arrange
        _request.PartySize = 6; // The selected table seats four.

        // Act
        var result = await _service.BookTableAsync(_request, CustomerId);

        // Assert
        AssertRejectedBeforeLock(result, BookingFailureReason.PartyTooLarge);
    }

    [Fact]
    public async Task BookTableAsync_WhenTimeSlotIsInThePast_RejectsRequest()
    {
        _request.TimeSlot = DateTimeOffset.UtcNow.AddDays(-1);

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertRejectedBeforeLock(result, BookingFailureReason.TimeSlotInPast);
    }

    [Fact]
    public async Task BookTableAsync_WhenRestaurantDoesNotExist_RejectsRequest()
    {
        _restaurants.Setup(x => x.GetByIdAsync(_restaurant.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Restaurant?)null);

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertRejectedBeforeLock(result, BookingFailureReason.RestaurantNotFound);
    }

    [Fact]
    public async Task BookTableAsync_WhenRestaurantHasNoHoursForRequestedDay_RejectsRequest()
    {
        _restaurant.OperatingHours.RemoveAll(
            hours => hours.DayOfWeek == _request.TimeSlot.DayOfWeek);

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertRejectedBeforeLock(result, BookingFailureReason.RestaurantClosed);
    }

    [Theory]
    [InlineData(9, 59, false)]
    [InlineData(10, 0, true)]
    [InlineData(21, 59, true)]
    [InlineData(22, 0, false)]
    public async Task BookTableAsync_OpeningAndClosingBoundaries_AreRespected(
        int hour, int minute, bool expectedSuccess)
    {
        _request.TimeSlot = FutureSlot(hour, minute);

        var result = await _service.BookTableAsync(_request, CustomerId);

        if (expectedSuccess)
            Assert.True(result.IsSuccess);
        else
            AssertRejectedBeforeLock(result, BookingFailureReason.RestaurantClosed);
    }

    [Theory]
    [InlineData(17, 59, false)]
    [InlineData(18, 0, true)]
    [InlineData(1, 59, true)]
    [InlineData(2, 0, false)]
    public async Task BookTableAsync_WithIdenticalOvernightHoursEveryDay_RespectsBoundaries(
        int hour, int minute, bool expectedSuccess)
    {
        foreach (var hours in _restaurant.OperatingHours)
        {
            hours.OpeningTime = new TimeOnly(18, 0);
            hours.ClosingTime = new TimeOnly(2, 0);
        }
        _request.TimeSlot = FutureSlot(hour, minute);

        var result = await _service.BookTableAsync(_request, CustomerId);

        if (expectedSuccess)
            Assert.True(result.IsSuccess);
        else
            AssertRejectedBeforeLock(result, BookingFailureReason.RestaurantClosed);
    }

    [Fact]
    public async Task BookTableAsync_WhenRedisLockIsDenied_DoesNotSaveOrPublish()
    {
        _lock.Setup(x => x.AcquireLockAsync(
                _request.TableId, _request.TimeSlot, TimeSpan.FromSeconds(30)))
            .ReturnsAsync(false);

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertFailure(result, BookingFailureReason.SlotLocked);
        _lock.Verify(x => x.AcquireLockAsync(
            _request.TableId, _request.TimeSlot, TimeSpan.FromSeconds(30)), Times.Once);
        VerifyNoWritesOrEvents();
    }

    [Fact]
    public async Task BookTableAsync_WhenRepositoryRejectsDuplicate_DoesNotPublish()
    {
        _reservations.Setup(x => x.TryCreateAsync(
                It.IsAny<Reservation>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var result = await _service.BookTableAsync(_request, CustomerId);

        AssertFailure(result, BookingFailureReason.AlreadyBooked);
        _reservations.Verify(x => x.TryCreateAsync(
            It.IsAny<Reservation>(), It.IsAny<CancellationToken>()), Times.Once);
        _publisher.Verify(x => x.PublishReservationCreatedAsync(
            It.IsAny<Reservation>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task BookTableAsync_WhenKafkaPublishFailsAfterSave_ReturnsSuccess()
    {
        _publisher.Setup(x => x.PublishReservationCreatedAsync(
                It.IsAny<Reservation>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("Simulated Kafka failure"));

        var result = await _service.BookTableAsync(_request, CustomerId);

        // This documents the current save-first behavior, not a delivery guarantee.
        Assert.True(result.IsSuccess);
        var reservation = Assert.IsType<Reservation>(result.Reservation);
        _reservations.Verify(x => x.TryCreateAsync(
            reservation, It.IsAny<CancellationToken>()), Times.Once);
        _publisher.Verify(x => x.PublishReservationCreatedAsync(
            reservation, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task GetByRestaurantIdAsync_ReturnsRepositoryReservations()
    {
        IReadOnlyList<Reservation> bookings = new List<Reservation>
        {
            new() { RestaurantId = _restaurant.Id, CustomerId = CustomerId }
        };
        using var cancellation = new CancellationTokenSource();
        _reservations.Setup(x => x.GetByRestaurantIdAsync(_restaurant.Id, cancellation.Token))
            .ReturnsAsync(bookings);

        var result = await _service.GetByRestaurantIdAsync(_restaurant.Id, cancellation.Token);

        Assert.Same(bookings, result);
        _reservations.Verify(x => x.GetByRestaurantIdAsync(
            _restaurant.Id, cancellation.Token), Times.Once);
    }

    [Fact]
    public async Task UpdateStatusAsync_ForwardsStatusAndCancellationToken()
    {
        var reservation = new Reservation
        {
            RestaurantId = _restaurant.Id,
            Status = ReservationStatus.Confirmed
        };
        using var cancellation = new CancellationTokenSource();
        _reservations.Setup(x => x.UpdateStatusAsync(
                _restaurant.Id, reservation.Id, ReservationStatus.Confirmed, cancellation.Token))
            .ReturnsAsync(reservation);

        var result = await _service.UpdateStatusAsync(
            _restaurant.Id, reservation.Id, ReservationStatus.Confirmed, cancellation.Token);

        Assert.Same(reservation, result);
        _reservations.Verify(x => x.UpdateStatusAsync(
            _restaurant.Id, reservation.Id, ReservationStatus.Confirmed, cancellation.Token), Times.Once);
    }

    private static void AssertFailure(BookingResult result, BookingFailureReason reason)
    {
        Assert.False(result.IsSuccess);
        Assert.Null(result.Reservation);
        Assert.Equal(reason, result.FailureReason);
    }

    private void AssertRejectedBeforeLock(BookingResult result, BookingFailureReason reason)
    {
        AssertFailure(result, reason);
        _lock.Verify(x => x.AcquireLockAsync(
            It.IsAny<Guid>(), It.IsAny<DateTimeOffset>(), It.IsAny<TimeSpan>()), Times.Never);
        VerifyNoWritesOrEvents();
    }

    private void VerifyNoWritesOrEvents()
    {
        _reservations.Verify(x => x.TryCreateAsync(
            It.IsAny<Reservation>(), It.IsAny<CancellationToken>()), Times.Never);
        _publisher.Verify(x => x.PublishReservationCreatedAsync(
            It.IsAny<Reservation>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
