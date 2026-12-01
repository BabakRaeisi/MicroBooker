# Learning backend testing with MicroBooker

Start with `MicroBooker.UnitTests/ReservationServiceTests.cs`. These are xUnit unit tests of the real application service, using Moq to simulate its dependencies. No external services or secrets are needed.

## Run

From the repository root:

```bash
dotnet test MicroBooker.UnitTests/MicroBooker.UnitTests.csproj
```

Run a single test:

```bash
dotnet test MicroBooker.UnitTests/MicroBooker.UnitTests.csproj --filter FullyQualifiedName~WhenPartyExceedsCapacity
```

List cases:

```bash
dotnet test MicroBooker.UnitTests/MicroBooker.UnitTests.csproj --list-tests
```

## Read a test

1. Arrange: build the input and configure mock dependencies with Setup and ReturnsAsync.
2. Act: call the real BookTableAsync method.
3. Assert: compare the actual result to the expected business result.
4. Verify: confirm external operations happened only when expected (Times.Once or Times.Never).

A Fact is a single case; a Theory runs the same test with different InlineData. Each test has a fresh class instance, so modifying a table or restaurant in one test does not affect another.

Start with WhenPartyExceedsCapacity. Inspect AssertRejectedBeforeLock to see why checking the absence of side effects matters. Then study WhenRequestIsValid and WhenRedisLockIsDenied.

## Scope and limitations

The tests cover valid booking, seven validation failures, opening/closing boundaries, identical overnight hours on every day, simulated lock denial, simulated duplicate rejection, Kafka publication failure after saving, retrieval and status update delegation.

These tests describe the existing service, including the save-first Kafka failure behavior. They do not prove Redis exclusivity under concurrent requests, MongoDB index enforcement, reliable Kafka delivery, API-level DTO validation, or JWT authorization. They also do not establish correct overnight scheduling across differently configured adjacent days or restaurant time zones. Those need dedicated integration and business-rule tests. No production service behavior was changed.

## CI

The CI workflow runs dotnet test after the solution builds. Docker image publication depends on that job succeeding. Test failures block image publication.
