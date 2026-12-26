CREATE TYPE "public"."role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "blogPosts" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"slug" varchar(180) NOT NULL,
	"excerpt" text NOT NULL,
	"content" text NOT NULL,
	"coverImageUrl" text,
	"tags" text NOT NULL,
	"isPublished" integer DEFAULT 0,
	"publishedAt" timestamp,
	"order" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blogPosts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"issuer" varchar(255),
	"issuedDate" varchar(80) NOT NULL,
	"description" text NOT NULL,
	"imageUrl" text,
	"certificateUrl" text,
	"order" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chatLogs" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitorId" varchar(255) NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contactSubmissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(320) NOT NULL,
	"message" text NOT NULL,
	"isRead" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "experiences" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"organization" varchar(255) NOT NULL,
	"location" varchar(255),
	"startDate" varchar(80) NOT NULL,
	"endDate" varchar(80) NOT NULL,
	"description" text NOT NULL,
	"technologies" text NOT NULL,
	"order" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "newsletterSubscribers" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(320) NOT NULL,
	"isActive" integer DEFAULT 1,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "newsletterSubscribers_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text NOT NULL,
	"category" varchar(120) NOT NULL,
	"technologies" text NOT NULL,
	"imageUrl" text,
	"projectUrl" text,
	"githubUrl" text,
	"order" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ragKnowledgeBase" (
	"id" serial PRIMARY KEY NOT NULL,
	"chunkId" varchar(255) NOT NULL,
	"content" text NOT NULL,
	"embedding" text,
	"metadata" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ragKnowledgeBase_chunkId_unique" UNIQUE("chunkId")
);
--> statement-breakpoint
CREATE TABLE "resumeAnalyzerLogs" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitorId" varchar(255) NOT NULL,
	"jobDescription" text NOT NULL,
	"matchScore" integer,
	"analysis" text,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resumeAssets" (
	"id" serial PRIMARY KEY NOT NULL,
	"fileName" varchar(255) NOT NULL,
	"dataUrl" text NOT NULL,
	"byteSize" integer NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"percentage" integer NOT NULL,
	"category" varchar(120) DEFAULT 'Technical' NOT NULL,
	"order" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "testimonials" (
	"id" serial PRIMARY KEY NOT NULL,
	"authorName" varchar(255) NOT NULL,
	"authorTitle" varchar(255) NOT NULL,
	"authorCompany" varchar(255) NOT NULL,
	"content" text NOT NULL,
	"rating" integer DEFAULT 5,
	"isApproved" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"openId" varchar(64) NOT NULL,
	"name" text,
	"email" varchar(320),
	"loginMethod" varchar(64),
	"role" "role" DEFAULT 'user' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"lastSignedIn" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_openId_unique" UNIQUE("openId")
);
