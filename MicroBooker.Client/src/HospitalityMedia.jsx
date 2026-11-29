// Illustrative photography, not images of registered restaurants.
const diningPhoto = "https://images.unsplash.com/photo-1777270695079-2ee60686f60e?auto=format&fit=crop&w=1600&q=80";
const partnerPhoto = "https://images.unsplash.com/photo-1774101200315-8ac504fa0fd4?auto=format&fit=crop&w=1400&q=80";
export const HospitalityImage = ({ partner = false, className = "" }) => (
  <div className={"hospitality-image " + className}>
    <img src={partner ? partnerPhoto : diningPhoto} alt="" decoding="async" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true; }} />
  </div>
);
