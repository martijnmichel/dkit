import type { ReactNode } from "react";
import { modules } from "@/lib/dkit/config";

type ModConfig = {
  blocks?: readonly string[];
};

function installed(moduleId: string): ModConfig | null {
  if (!(moduleId in modules)) return null;
  return (modules as Record<string, ModConfig>)[moduleId] ?? null;
}

function pickBlock(mod: ModConfig, preferred: string[]): string | null {
  const set = new Set(mod.blocks ?? []);
  for (const id of preferred) {
    if (set.has(id)) return id;
  }
  return null;
}

/** Renders installed marketing modules as homepage sections (skips missing ones). */
export async function HomeSections() {
  const sections: ReactNode[] = [];

  const services = installed("services");
  if (services) {
    const block = pickBlock(services, [
      "service-list-cards",
      "service-list",
    ]);
    if (block === "service-list-cards") {
      const { ServiceListCards } = await import(
        "@/components/dkit/services/service-list-cards"
      );
      sections.push(<ServiceListCards key="services" />);
    } else if (block === "service-list") {
      const { ServiceList } = await import(
        "@/components/dkit/services/service-list"
      );
      sections.push(<ServiceList key="services" />);
    }
  }

  const projects = installed("projects");
  if (projects) {
    const block = pickBlock(projects, [
      "projects-carousel",
      "project-list-cards",
      "project-list",
    ]);
    if (block === "projects-carousel") {
      const { ProjectsCarousel } = await import(
        "@/components/dkit/projects/carousel"
      );
      sections.push(<ProjectsCarousel key="projects" />);
    } else if (block === "project-list-cards") {
      const { ProjectListCards } = await import(
        "@/components/dkit/projects/project-list-cards"
      );
      sections.push(<ProjectListCards key="projects" />);
    } else if (block === "project-list") {
      const { ProjectList } = await import(
        "@/components/dkit/projects/project-list"
      );
      sections.push(<ProjectList key="projects" />);
    }
  }

  const team = installed("team");
  if (team) {
    const block = pickBlock(team, ["team-list-cards", "team-list"]);
    if (block === "team-list-cards") {
      const { TeamListCards } = await import(
        "@/components/dkit/team/list-cards"
      );
      sections.push(<TeamListCards key="team" />);
    } else if (block === "team-list") {
      const { TeamList } = await import("@/components/dkit/team/list");
      sections.push(<TeamList key="team" />);
    }
  }

  const testimonials = installed("testimonials");
  if (testimonials) {
    const block = pickBlock(testimonials, [
      "testimonials-carousel",
      "testimonials-list-cards",
      "testimonials-list",
    ]);
    if (block === "testimonials-carousel") {
      const { TestimonialsCarousel } = await import(
        "@/components/dkit/testimonials/carousel"
      );
      sections.push(<TestimonialsCarousel key="testimonials" />);
    } else if (block === "testimonials-list-cards") {
      const { TestimonialsListCards } = await import(
        "@/components/dkit/testimonials/list-cards"
      );
      sections.push(<TestimonialsListCards key="testimonials" />);
    } else if (block === "testimonials-list") {
      const { TestimonialsList } = await import(
        "@/components/dkit/testimonials/list"
      );
      sections.push(<TestimonialsList key="testimonials" />);
    }
  }

  const faq = installed("faq");
  if (faq) {
    const block = pickBlock(faq, ["faq-list"]);
    if (block === "faq-list") {
      const { FaqList } = await import("@/components/dkit/faq/list");
      sections.push(<FaqList key="faq" />);
    }
  }

  const blog = installed("blog");
  if (blog) {
    const block = pickBlock(blog, [
      "blog-list-cards",
      "blog-infinite-list",
      "blog-list",
    ]);
    if (block === "blog-list-cards") {
      const { BlogListCards } = await import(
        "@/components/dkit/blog/list-cards"
      );
      sections.push(<BlogListCards key="blog" />);
    } else if (block === "blog-infinite-list") {
      const { BlogInfiniteList } = await import(
        "@/components/dkit/blog/infinite-list"
      );
      sections.push(<BlogInfiniteList key="blog" />);
    } else if (block === "blog-list") {
      const { BlogList } = await import("@/components/dkit/blog/list");
      sections.push(<BlogList key="blog" />);
    }
  }

  const contact = installed("contact-form");
  if (contact) {
    const block = pickBlock(contact, ["contact-form-ui"]);
    if (block === "contact-form-ui") {
      const { ContactForm } = await import(
        "@/components/dkit/contact-form/ui"
      );
      sections.push(
        <section key="contact" className="mx-auto max-w-2xl px-6 py-16">
          <ContactForm />
        </section>,
      );
    }
  }

  if (!sections.length) return null;

  return <div className="flex flex-col gap-4">{sections}</div>;
}
