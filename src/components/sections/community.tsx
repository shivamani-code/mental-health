import { Link } from "@tanstack/react-router";

export function Community() {
  return (
    <section id="community" className="page-section">
      <div className="section-inner">
        <h2 className="section-heading">Community</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Community participation is closed while moderation and reporting
          procedures are being prepared.
        </p>
        <Link to="/guidelines" className="mt-3 inline-block underline">
          Read the community guidelines
        </Link>
      </div>
    </section>
  );
}
