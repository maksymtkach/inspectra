import { Breadcrumbs } from "@/components/ui";
import {
  ResearchArtifactsSection,
  ResearchLimitationsAndInterpretationSection,
  ResearchMlAndDatasetSection,
  ResearchOverviewSection,
  ResearchPipelineAndSignalsSection,
  ResearchProblemSection,
  ResearchResultsSection,
} from "@/components/research/content";
import { ResearchHero, ResearchSidebar } from "@/components/research/layout";

export default function ResearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 lg:px-10">
      <Breadcrumbs className="mb-6" items={[{ label: "Головна", href: "/" }, { label: "Про систему" }]} />

      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        <ResearchSidebar />
        <main className="min-w-0">
          <ResearchHero />
          <ResearchOverviewSection />
          <ResearchProblemSection />
          <ResearchPipelineAndSignalsSection />
          <ResearchMlAndDatasetSection />
          <ResearchResultsSection />
          <ResearchLimitationsAndInterpretationSection />
          <ResearchArtifactsSection />
        </main>
      </div>
    </div>
  );
}
