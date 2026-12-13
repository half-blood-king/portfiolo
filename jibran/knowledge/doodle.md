---
title: Doodle (growth and frontend)
source: Experience at Doodle
---

## Doodle overview

Doodle is a scheduling platform that serves about 30 million people a month. I've worked on it through CodingCops since May 2026: first leading the My-Time module as a frontend engineer (May to October 2026), then as a senior full-stack engineer on the growth team (since 15 October 2026).

## Growth team: services and architecture

On the growth team I build and run Go and Spring Boot microservices for growth features. The services communicate through Kafka event streams and run on Kubernetes. I led the system design for handling incoming user traffic across the growth services.

The platform has more than 600 services. Sign-up, invite and purchase events flow through Kafka to the services that act on them. A Kafka backfill I worked on brought back about 17% of users who had dropped off. New dev environments come up in about 10 minutes.

<!-- TODO(Jibran): one hard design decision and the trade-off you picked. -->

## Referral system

I designed and built Doodle's referral system.

<!-- TODO(Jibran): how it works (tracking, attribution, reward rules, fraud checks), what you built vs. reused, and any result you can share (signups or share rate). -->

## Experiments and retention

I run product experiments with GrowthBook feature flags and A/B tests. Growth work I was part of lifted user retention by 10%.

I integrate Iterable and Intercom so onboarding, activation and retention journeys trigger from product events.

## Billing

I work on billing with Chargebee, including a per-country billing experiment that is running now.

<!-- TODO(Jibran): one example experiment: hypothesis, what changed, result. -->

## CI/CD and quality

I own CI/CD end to end for the team's services, with SonarQube quality gates, CodeRabbit AI code review and an 80% test coverage gate on new code. We deploy to production every day, and the goal is boring releases.

## My-Time module (frontend, May to October 2026)

Before moving to growth, I led the My-Time module in Next.js (App Router), TypeScript and React Server Components: component architecture, state management, API integration and performance. I built and consumed REST and GraphQL APIs for teams and organizations, integrated GitHub APIs, and used Cloudflare Workers to improve performance and reliability.

I led a team of 28 on My-Time, and we cut page loads from 1-2 minutes to under 20 seconds. It runs on Next.js server components at the edge.
