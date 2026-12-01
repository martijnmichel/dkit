import { BookingForm } from "@/components/dkit/booking-form/ui";

export default function Page() {
  return (
    <main className="container py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">Booking</h1>
      <BookingForm />
    </main>
  );
}
