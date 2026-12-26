import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Star } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import SectionHeading from '@/components/SectionHeading';

export default function TestimonialsSection() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    rating: 5,
    feedback: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: approvedTestimonials, isLoading } = trpc.portfolio.getTestimonials.useQuery();
  const feedbackMutation = trpc.feedback.submit.useMutation();
  const testimonials = (approvedTestimonials ?? []).map((testimonial) => ({
    id: testimonial.id,
    author: testimonial.authorName,
    title: testimonial.authorTitle,
    company: testimonial.authorCompany,
    content: testimonial.content,
    rating: testimonial.rating ?? 5,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await feedbackMutation.mutateAsync(formData);
      toast.success('Thank you for your feedback!');
      setFormData({
        name: '',
        email: '',
        company: '',
        rating: 5,
        feedback: '',
      });
    } catch (error) {
      toast.error('Failed to submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="feedback" className="portfolio-section">
      <div className="space-y-16">
        {/* Section Header */}
        <SectionHeading title="Client" muted="feedback.">
          Don't just take my word for it. Here's what my clients have to say.
        </SectionHeading>

        {/* Testimonials */}
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {[0, 1].map((item) => (
              <div key={item} className="h-48 animate-pulse rounded-lg border border-white/10 bg-white/5" />
            ))}
          </div>
        ) : testimonials.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground">
            No client feedback published yet.
          </div>
        ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {testimonials.map((testimonial) => (
            <div
              key={testimonial.id}
              className="p-6 md:p-8 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 smooth-transition"
            >
              {/* Rating */}
              <div className="flex gap-1 mb-4">
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star
                    key={i}
                    size={16}
                    className="fill-accent text-accent"
                  />
                ))}
              </div>

              {/* Quote */}
              <p className="text-foreground leading-relaxed mb-6">
                "{testimonial.content}"
              </p>

              {/* Author */}
              <div>
                <p className="font-semibold text-foreground">{testimonial.author}</p>
                <p className="text-sm text-muted-foreground">
                  {testimonial.title}, {testimonial.company}
                </p>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* Feedback Form */}
        <div className="grid gap-8 border-t border-white/10 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
          <div>
            <h3 className="text-2xl font-bold tracking-tight mb-2">Leave Your Feedback</h3>
            <p className="text-muted-foreground">
              Share your experience working with me. Your feedback helps me improve.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="feedback-name" className="text-sm font-medium text-foreground">Your Name</label>
                <Input
                  id="feedback-name"
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="feedback-email" className="text-sm font-medium text-foreground">Email</label>
                <Input
                  id="feedback-email"
                  type="email"
                  placeholder="john@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="feedback-company" className="text-sm font-medium text-foreground">Company / Position</label>
              <Input
                id="feedback-company"
                type="text"
                placeholder="Your company or position"
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className="bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    aria-label={`Set rating to ${rating} star${rating === 1 ? '' : 's'}`}
                    onClick={() => setFormData({ ...formData, rating })}
                    className="smooth-transition"
                  >
                    <Star
                      size={24}
                      className={`${
                        rating <= formData.rating
                          ? 'fill-accent text-accent'
                          : 'text-muted-foreground'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="feedback-message" className="text-sm font-medium text-foreground">Your Feedback</label>
              <Textarea
                id="feedback-message"
                placeholder="Share your experience working with me..."
                value={formData.feedback}
                onChange={(e) => setFormData({ ...formData, feedback: e.target.value })}
                required
                minLength={10}
                className="bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground min-h-32"
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-semibold py-6 rounded-lg smooth-transition"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
