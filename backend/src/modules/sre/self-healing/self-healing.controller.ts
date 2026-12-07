import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { Roles, RolesGuard, UserRole } from '../../../common/guards/roles.guard';
import {
  PredictiveTelemetryModelService,
  AutoregressiveForecast,
} from './predictive-telemetry-model.service';
import {
  PredictiveAutoscalerService,
} from './predictive-autoscaler.service';
import {
  DynamicPriorityLoadShedderService,
  PriorityTier,
} from './dynamic-priority-load-shedder.service';
import {
  CanaryChaosDeadlockDetectorService,
} from './canary-chaos-deadlock-detector.service';

@ApiTags('sre-self-healing')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@Controller('sre/self-healing')
export class SelfHealingController {
  constructor(
    private readonly telemetryModel: PredictiveTelemetryModelService,
    private readonly autoscaler: PredictiveAutoscalerService,
    private readonly loadShedder: DynamicPriorityLoadShedderService,
    private readonly chaosDetector: CanaryChaosDeadlockDetectorService,
  ) {}

  @Get('telemetry')
  @ApiOperation({ summary: 'Streaming telemetry and 3-5 minute autoregressive saturation forecast' })
  getTelemetryForecast(): AutoregressiveForecast {
    return this.telemetryModel.evaluateForecast();
  }

  @Get('autoscaler')
  @ApiOperation({ summary: 'Predictive Horizontal Pod Autoscaler status and scaling history' })
  getAutoscalerStatus() {
    return {
      deployments: this.autoscaler.getDeploymentStates(),
      recentScalingEvents: this.autoscaler.getScalingHistory(),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('load-shedding')
  @ApiOperation({ summary: 'Dynamic priority-tier load shedding telemetry and battle socket protection' })
  getLoadSheddingStatus() {
    return {
      telemetry: this.loadShedder.getTelemetry(),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('canary-chaos')
  @ApiOperation({ summary: 'Continuous canary chaos experiment status and deadlock isolation log' })
  getCanaryChaosStatus() {
    return {
      stats: this.chaosDetector.getStats(),
      recentIncidents: this.chaosDetector.getIncidentHistory(),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('admit-job')
  @ApiOperation({ summary: 'Evaluate dynamic priority-tier admission for background or interactive jobs' })
  evaluateJobAdmission(
    @Body() body: { jobName: string; tier: PriorityTier },
  ) {
    return this.loadShedder.evaluateAdmission(body.jobName, body.tier);
  }

  @Post('trigger-chaos')
  @ApiOperation({ summary: 'Trigger an immediate low-impact background chaos experiment on a canary pod' })
  triggerCanaryChaos() {
    this.chaosDetector.runNextCanaryExperiment();
    return {
      triggered: true,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('simulate-load')
  @ApiOperation({ summary: 'Simulate queue surge to trigger 3-5m predictive autoscaling and load shedding' })
  simulateLoad(
    @Body() body: { queueDepth: number; p99LatencyMs?: number },
  ) {
    this.telemetryModel.ingestTelemetry({
      queueDepth: body.queueDepth,
      p99LatencyMs: body.p99LatencyMs || 120,
    });
    this.autoscaler.evaluateAutoscaling();
    return {
      simulatedQueueDepth: body.queueDepth,
      forecast: this.telemetryModel.evaluateForecast(),
      autoscalerDeployments: this.autoscaler.getDeploymentStates(),
      loadShedding: this.loadShedder.getTelemetry(),
    };
  }
}
