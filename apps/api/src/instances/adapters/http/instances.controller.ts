import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { type InstanceStatus, ManageInstances } from "../../application/manage-instances.js";
import { ManagerGuard } from "./manager.guard.js";
import { fromProfile, profileSchema } from "./profile.js";

const createSchema = z.object({ profile: profileSchema, port: z.number().int().min(1024).max(65535).optional() });
const updateSchema = z.object({ profile: profileSchema });
const adminSchema = z.object({ email: z.email(), password: z.string().min(8) });
const menuSchema = z.object({ items: z.array(z.looseObject({ name: z.string() })) });

/** 202 means it has begun. `GET /instances` tells how it goes. */
@UseGuards(ManagerGuard)
@Controller("instances")
export class InstancesController {
  constructor(private readonly instances: ManageInstances) {}

  @Get()
  list(): Promise<InstanceStatus[]> {
    return this.instances.list();
  }

  @Post()
  @HttpCode(202)
  async create(@Body({ schema: createSchema }) { profile, port }: z.infer<typeof createSchema>): Promise<void> {
    const { tenant, setup } = fromProfile(profile);
    await this.instances.create(tenant, setup, port);
  }

  @Post("update")
  @HttpCode(202)
  async update(@Body({ schema: updateSchema }) { profile }: z.infer<typeof updateSchema>): Promise<void> {
    const { tenant, setup } = fromProfile(profile);
    await this.instances.update(tenant, setup);
  }

  @Post(":slug/start")
  @HttpCode(202)
  async start(@Param("slug") slug: string): Promise<void> {
    await this.instances.start(slug);
  }

  @Post(":slug/stop")
  @HttpCode(202)
  async stop(@Param("slug") slug: string): Promise<void> {
    await this.instances.stop(slug);
  }

  @Post(":slug/admins")
  @HttpCode(204)
  async addAdmin(
    @Param("slug") slug: string,
    @Body({ schema: adminSchema }) { email, password }: z.infer<typeof adminSchema>,
  ): Promise<void> {
    await this.instances.addAdmin(slug, email, password);
  }

  @Post(":slug/sample-menu")
  @HttpCode(204)
  async addSampleMenu(
    @Param("slug") slug: string,
    @Body({ schema: menuSchema }) { items }: z.infer<typeof menuSchema>,
  ): Promise<void> {
    await this.instances.addSampleMenu(slug, items);
  }
}
