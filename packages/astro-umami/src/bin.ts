#!/usr/bin/env node
import { fail, main } from "./cli";

try {
  process.exitCode = await main(process.argv.slice(2), process.env);
} catch (error) {
  process.exitCode = fail(error instanceof Error ? error.message : String(error));
}
