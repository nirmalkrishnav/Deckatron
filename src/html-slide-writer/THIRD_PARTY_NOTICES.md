---
title: HTML slide writer third-party notices
description: Redistribution of the generated slide runtime and dependency notices
---

## Generated HTML runtime

Generated slides redistribute Apache ECharts, zrender and TypeScript tslib
browser code. ECharts is Apache-2.0 licensed, zrender is BSD-3-Clause licensed,
and tslib is 0BSD licensed. Their installed packages remain authoritative for
the license text and copyright notices.

[build.mjs](build.mjs) collects licenses, Apache NOTICE files and separate
copyright notices from the packages actually included by esbuild.
Missing license files fail the build. The renderer embeds the collected text
in every generated HTML file, accessible through its Runtime notices button.
Inline legal comments are also retained by the bundler.

Keep those embedded notices and legal comments when copying or redistributing
a generated slide. Do not replace them with this summary.

## Server and build dependencies

React/ReactDOM, Dagre and Sharp run on the server; the OpenAI and A2A clients are
not shipped as browser code. Other dependencies and build/test tools retain
their own installed license files. Consult the exact resolved versions in
[package-lock.json](package-lock.json) and their package licenses when
redistributing the server application or dependencies.

Caller-supplied prose, dataset facts and images are not licensed by these
libraries. The caller remains responsible for having permission to include
and distribute that content.
