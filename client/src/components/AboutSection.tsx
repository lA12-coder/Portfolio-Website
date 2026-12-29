import React from 'react';
import SectionHeading from '@/components/SectionHeading';

export default function AboutSection() {
  return (
    <section id="about" className="portfolio-section">
      <div className="space-y-16">
        <SectionHeading title="About" muted="me." />

        <div className="max-w-3xl space-y-6">
          <p className="text-lg text-muted-foreground leading-relaxed">
            I'm a Software Engineer and Cybersecurity Practitioner who enjoys understanding technology from both sides: building systems that solve real-world problems and testing them to uncover weaknesses before someone else does.
          </p>
          <p className="text-lg text-muted-foreground leading-relaxed">
            I've worked on full-stack applications, backend REST API, ERP systems, and AI automation solutions. I enjoy taking ideas from concept to production, designing reliable systems, and solving engineering challenges that go beyond simply making things work.
          </p>
          <p className="text-lg text-muted-foreground leading-relaxed">
            My engineering interests extend into cybersecurity, particularly penetration testing, network security, vulnerability assessment, and understanding how attackers approach modern systems. I believe that writing secure software requires more than following best practices. It requires thinking critically about how systems can fail.
          </p>
          <p className="text-lg font-semibold leading-relaxed text-foreground">
            My approach is simple: build with purpose, think like an engineer, and test like an attacker.
          </p>
        </div>
      </div>
    </section>
  );
}
