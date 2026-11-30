import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";
import {
  TestimonialsCarouselClient,
  type TestimonialSlide,
} from "./testimonials-carousel-client";

/** Uses your project's shadcn carousel — full-bleed, one quote per slide. */
export async function TestimonialsCarousel() {
  const testimonials = await getTestimonials();
  const slides: TestimonialSlide[] = testimonials.map((t) => ({
    id: t.id,
    quote: t.quote,
    author_name: t.author_name,
    author_role: t.author_role,
    company: t.company,
    avatarUrl: testimonialAvatarUrl(t),
  }));

  return <TestimonialsCarouselClient slides={slides} />;
}
