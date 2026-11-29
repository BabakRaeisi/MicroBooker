import BrandMark from "./BrandMark";
const SiteFooter = ({ onNavigate }) => (
  <footer className="site-footer">
    <div className="footer-brand"><BrandMark /><div><strong>MicroBooker</strong><p>Good food. Great company.</p></div></div>
    <nav aria-label="Footer"><button type="button" onClick={() => onNavigate("/")}>Discover restaurants</button><button type="button" onClick={() => onNavigate("/admin")}>For restaurants</button></nav>
    <small>© {new Date().getFullYear()} MicroBooker</small>
  </footer>
);
export default SiteFooter;
