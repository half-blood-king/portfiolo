---
title: Perpetual Intelligence (AI governance platform)
source: Experience at Perpetual Intelligence
---

## Perpetual Intelligence overview

Perpetual Intelligence is an enterprise AI governance platform: a control plane that stops data leakage and policy violations across AI models and agents. I worked on it from May 2025 to May 2026 through CodingCops and built the platform end to end across FastAPI (Python), Go and Node.js/TypeScript services, a Next.js front end and PostgreSQL.

## RAG system design

I designed the platform's RAG system ("Villa RAG"): document ingestion, embeddings, and vector retrieval on PostgreSQL with pgvector, with guardrails on both prompts and responses. It grounds LLM answers in company documents. We used OpenAI and Gemini models alongside self-hosted ones.

<!-- TODO(Jibran): chunking strategy, embedding model, top-k and any re-ranking, how you evaluated retrieval quality, document volume, and latency. -->

## Self-hosted inference and DevOps

I ran self-hosted inference with Ollama and vLLM, deployed on AWS EKS and ECS with Docker, CI/CD and CloudWatch monitoring. I owned DevOps for the platform on AWS.

<!-- TODO(Jibran): which models you served, GPU/instance types, and any cost or latency result. -->

## MCP servers and guardrails

I built MCP servers that expose governed tools and data to models, and LLM guardrails around them. I also built a policy-enforcing security proxy over Claude Code for AI coding-agent traffic, and integrated Portkey for LLM tracing plus token, cost and latency analytics.

## Authorization

I implemented fine-grained authorization over models, tools and data: attribute-based access control (ABAC) through Microsoft Entra, and relationship-based access control (ReBAC) through SpiceDB.
