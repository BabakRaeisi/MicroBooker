import { FiArrowRight, FiCalendar, FiClipboard, FiGrid, FiSettings } from "react-icons/fi";
import { HospitalityImage } from "./HospitalityMedia";
const benefits = [
  { Icon: FiSettings, title: "Your restaurant, your way", copy: "Set up your restaurant profile, contact details and weekly opening hours." },
  { Icon: FiGrid, title: "A table for every occasion", copy: "Define tables and seating capacities so diners can choose a suitable table." },
  { Icon: FiClipboard, title: "Bookings in one place", copy: "Review reservation requests and update their status from your partner dashboard." },
];
const PartnerLanding = ({ onAuthOpen }) => (
  <div className="partner-landing">
    <section className="partner-landing-hero">
      <div className="partner-landing-copy">
        <span className="eyebrow">MicroBooker for restaurants</span>
        <h1>Focus on hospitality.<br /><em>We'll help with the bookings.</em></h1>
        <p>Give diners a way to discover your restaurant and request a table. Manage opening hours, seating and reservations from one workspace.</p>
        <div className="partner-hero-actions"><button className="primary-button" type="button" onClick={() => onAuthOpen("register")}>Create a partner account <FiArrowRight /></button><button className="ghost-button" type="button" onClick={() => onAuthOpen("login")}>Already a partner? Sign in</button></div>
      </div>
      <HospitalityImage partner className="partner-hero-photo" />
    </section>
    <section><div className="marketing-heading"><span className="eyebrow">Built around your dining room</span><h2>Run the floor, not a spreadsheet.</h2></div>
      <div className="benefit-grid">{benefits.map(({ Icon, title, copy }) => <article key={title}><span className="benefit-icon"><Icon /></span><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <section className="partner-start"><div className="marketing-heading"><span className="eyebrow">Getting started</span><h2>From your first table to your first booking.</h2></div>
      <ol className="partner-steps"><li><strong>01</strong><div><h3>Create your owner account</h3><p>Sign up with the details of the person managing your restaurant.</p></div></li><li><strong>02</strong><div><h3>Set up your restaurant</h3><p>Add your name, address, opening hours and seating.</p></div></li><li><strong>03</strong><div><h3>Manage reservations</h3><p>Review requests from diners and update booking statuses.</p></div></li></ol>
      <button type="button" className="primary-button" onClick={() => onAuthOpen("register")}><FiCalendar /> Get started</button>
    </section>
  </div>
);
export default PartnerLanding;
