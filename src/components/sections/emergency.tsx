import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function Emergency() {
  return (
    <section id="emergency" className="page-section bg-muted/50">
      <div className="section-inner">
        <h2 className="section-heading">Urgent and crisis support</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          MindAura is not an emergency service. If there is immediate danger,
          call your local emergency services and reach out to someone nearby you
          trust.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <h3 className="text-lg font-semibold">
              Emergency services in India
            </h3>
            <p>Police, fire and emergency medical assistance.</p>
            <Button asChild className="w-fit">
              <a href="tel:112">Call 112</a>
            </Button>
            <a
              className="w-fit text-sm underline"
              href="https://www.mha.gov.in/emergency-response-support-system-erss"
            >
              Ministry of Home Affairs
            </a>
          </Card>
          <Card className="p-5">
            <h3 className="text-lg font-semibold">Tele MANAS in India</h3>
            <p>Free mental health support, available 24 hours a day.</p>
            <Button asChild className="w-fit">
              <a href="tel:+9114416?oai_link_source=model_response_hotline">
                Call 14416
              </a>
            </Button>
            <a
              className="w-fit text-sm underline"
              href="https://telemanas.mohfw.gov.in/home?oai_link_source=model_response_hotline"
            >
              Tele MANAS official website
            </a>
          </Card>
        </div>
        <p className="mt-4">
          Outside India, use the emergency number for your location.
        </p>
      </div>
    </section>
  );
}
