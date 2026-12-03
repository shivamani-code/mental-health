import { SiteHeader } from "./site-header";
import { Footer } from "./sections/footer";

export function ArticleLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="section-inner py-12">
        <div className="max-w-3xl space-y-5">{children}</div>
      </main>
      <Footer />
    </>
  );
}
