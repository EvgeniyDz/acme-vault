import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { AppModule } from "./app.module.js";
import { HttpExceptionFilter } from "./common/http-exception.filter.js";

async function bootstrap() {
  await mkdir(
    path.join(path.resolve(process.env.STORAGE_PATH ?? "./storage"), "tmp"),
    { recursive: true },
  );
  const app = await NestFactory.create(AppModule, { cors: false });
  app.setGlobalPrefix("api");
  app.enableCors({
    origin: process.env.APP_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  await app.listen(Number(process.env.API_PORT ?? 4000), "0.0.0.0");
  console.log(
    `Data Room NestJS API listening on ${process.env.API_PORT ?? 4000}`,
  );
}

void bootstrap();
