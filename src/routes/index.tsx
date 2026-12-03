import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { Hero } from "@/components/sections/hero";
import { About } from "@/components/sections/about";
import { Tools } from "@/components/sections/tools";
import { ChatSection } from "@/components/sections/chat";
import { Emergency } from "@/components/sections/emergency";
import { Community } from "@/components/sections/community";
import { Blog } from "@/components/sections/blog";
import { Contact } from "@/components/sections/contact";
import { Footer } from "@/components/sections/footer";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <About />
        <Tools />
        <ChatSection />
        <Emergency />
        <Community />
        <Blog />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
