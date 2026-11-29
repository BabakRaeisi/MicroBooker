import { useEffect, useMemo, useState } from "react";
import {
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiCoffee,
  FiClock,
  FiMapPin,
  FiSearch,
} from "react-icons/fi";
import {
  formatClock,
  useAppContext,
} from "./context/AppContext";

import { HospitalityImage } from "./HospitalityMedia";

const CustomerHome = ({ onOpenRestaurant, onAuthOpen, onPartnerOpen }) => {
  const {
    isLoggedIn,
    restaurantDirectory,
    directoryLoading,
    loadRestaurantDirectory,
  } = useAppContext();
  const [query, setQuery] = useState("");

  useEffect(() => {
    void loadRestaurantDirectory();
  }, [loadRestaurantDirectory]);

  const visibleRestaurants = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) return restaurantDirectory;

    return restaurantDirectory.filter((restaurant) =>
      [restaurant.name, restaurant.address, restaurant.slug]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [query, restaurantDirectory]);

  return (
    <div className="marketplace-page">
      <section className="marketplace-hero guest-hero">
        <HospitalityImage className="guest-hero-photo" />
        <div className="guest-hero-copy">
          <span className="eyebrow">Make room for good moments</span>
          <h1>Good food.<br />Great company.<br /><em>Your table awaits.</em></h1>
          <p>Discover restaurants, explore their tables and opening hours, and plan your next meal in just a few clicks.</p>
          <form className="guest-search-form" onSubmit={(event) => {
            event.preventDefault();
            document.getElementById("restaurant-directory")?.scrollIntoView({ behavior: "smooth" });
          }}>
            <label className="restaurant-search"><FiSearch aria-hidden="true" /><input aria-label="Restaurant name or location" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Restaurant name or location" /></label>
            <button type="submit" className="primary-button">Find a table <FiArrowRight /></button>
          </form>
          <p className="guest-hero-note">Explore as a guest. Sign in when you're ready to book.</p>
        </div>
      </section>
      <section className="guest-how" aria-label="How MicroBooker works">
        <article><FiSearch /><div><strong>Discover a place</strong><p>Browse restaurants by name or location.</p></div></article>
        <article><FiCalendar /><div><strong>Pick your table</strong><p>Choose your date, time and party size.</p></div></article>
        <article><FiCheckCircle /><div><strong>Request a reservation</strong><p>Sign in and send your booking request.</p></div></article>
      </section>
      <section className="directory-section guest-directory" id="restaurant-directory">
        <div className="directory-heading">
          <div>
            <span className="eyebrow">Explore</span>
            <h2>Find somewhere worth sharing.</h2>
          </div>
          <span>{visibleRestaurants.length} restaurants</span>
        </div>

        {directoryLoading ? (
          <div className="directory-grid">
            {[1, 2, 3].map((item) => (
              <div className="restaurant-card skeleton-card" key={item} />
            ))}
          </div>
        ) : visibleRestaurants.length === 0 ? (
          <div className="empty-directory card">
            <div className="empty-directory-icon"><FiCoffee /></div><h3>{query ? "No matching restaurants" : "A seat is waiting for you"}</h3>
            <p>
              {query
                ? "Try a different search."
                : "Restaurants will appear here as they join MicroBooker."}
            </p>
            {query ? <button type="button" className="ghost-button" onClick={() => setQuery("")}>Clear search</button> : <button type="button" className="secondary-button" onClick={onPartnerOpen}>List your restaurant <FiArrowRight /></button>}
          </div>
        ) : (
          <div className="directory-grid">
            {visibleRestaurants.map((restaurant) => {
              const id = restaurant.id ?? restaurant.Id;
              const operatingHours =
                restaurant.operatingHours ?? restaurant.OperatingHours ?? [];
              const todayName = new Date().toLocaleDateString("en-US", {
                weekday: "long",
              });
              const todayHours = operatingHours.find(
                (item) => (item.dayOfWeek ?? item.DayOfWeek) === todayName,
              );

              return (
                <article className="restaurant-card" key={id}>
                  <div className="restaurant-card-banner">
                    <span>{restaurant.name.slice(0, 1).toUpperCase()}</span>
                  </div>
                  <div className="restaurant-card-body">
                    <div>
                      <span className="eyebrow">Available to book</span>
                      <h3>{restaurant.name}</h3>
                    </div>
                    <p>
                      <FiMapPin />
                      {restaurant.address}
                    </p>
                    <p>
                      <FiClock />
                      {todayHours
                        ? "Today " +
                          formatClock(
                            (
                              todayHours.openingTime ??
                              todayHours.OpeningTime
                            ).slice(0, 5),
                          ) +
                          " – " +
                          formatClock(
                            (
                              todayHours.closingTime ??
                              todayHours.ClosingTime
                            ).slice(0, 5),
                          )
                        : "Closed today"}
                    </p>
                    <button
                      type="button"
                      className="restaurant-card-action"
                      onClick={() => onOpenRestaurant(id)}
                    >
                      View & book
                      <FiArrowRight />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      {!isLoggedIn && <section className="guest-join">
        <div><span className="eyebrow">Your next night out</span><h2>Make more time for the good stuff.</h2><p>Create a diner account when you're ready to reserve a table.</p></div>
        <button className="primary-button" type="button" onClick={() => onAuthOpen("register")}>Create your account <FiArrowRight /></button>
      </section>}
      <section className="guest-partner-link">
        <div><strong>Own a restaurant?</strong><p>Bring your dining room online with MicroBooker Partners.</p></div>
        <button type="button" className="ghost-button" onClick={onPartnerOpen}>Explore the partner portal <FiArrowRight /></button>
      </section>
    </div>
  );
};

export default CustomerHome;
