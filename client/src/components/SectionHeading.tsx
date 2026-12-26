import React from 'react';

interface SectionHeadingProps {
  title: string;
  /** Second half of the title, shown in a quieter colour. */
  muted?: string;
  children?: React.ReactNode;
}

export default function SectionHeading({ title, muted, children }: SectionHeadingProps) {
  return (
    <div>
      <h2 className="text-4xl font-bold tracking-tight md:text-6xl">
        {title}
        {muted && <span className="text-muted-foreground"> {muted}</span>}
      </h2>
      {children && <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{children}</p>}
    </div>
  );
}
