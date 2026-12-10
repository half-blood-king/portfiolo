---
title: Doodle (growth and frontend)
source: Experience at Doodle
---

## Doodle overview

Doodle is a scheduling platform. I've worked on it through CodingCops since May 2026: first as a frontend engineer (May to October 2026), then as a product engineer on the growth team (October 2026 to now).

## Growth team: services and architecture

On the growth team I build and run Go and Spring Boot microservices for growth features. The services communicate through Kafka event streams and run on Kubernetes. I led the system design for handling incoming user traffic across the growth services.

<!-- TODO(Jibran): rough scale (events/day or requests/sec), number of services you own, and one hard design decision with the trade-off you picked. -->

## Referral system

I designed and built Doodle's referral system.

<!-- TODO(Jibran): how it works (tracking, attribution, reward rules, fraud checks), what you built vs. reused, and any result you can share (signups or share rate). -->

## Experiments and retention

I run product experiments with GrowthBook feature flags and A/B tests. Growth work I was part of lifted user retention by 10%.

I integrate Iterable and Intercom so onboarding, activation and retention journeys trigger from product events.

<!-- TODO(Jibran): one example experiment: hypothesis, what changed, result. -->

## CI/CD and quality

I own CI/CD end to end for the team's services, with SonarQube quality gates and CodeRabbit AI code review, and we ship to production daily.

## My-Time module (frontend, May to October 2026)

Before moving to growth, I led the My-Time module in Next.js (App Router), TypeScript and React Server Components: component architecture, state management, API integration and performance. I built and consumed REST and GraphQL APIs for teams and organizations, integrated GitHub APIs, and used Cloudflare Workers to improve performance and reliability.

<!-- TODO(Jibran): what My-Time does for users, and any performance numbers (e.g. load time before/after). -->
