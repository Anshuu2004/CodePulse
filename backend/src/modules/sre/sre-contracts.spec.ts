import { CgroupMemoryLimitTuner } from './cgroup-memory-limit-tuner.service';
import { ClientRumBeaconProcessor } from './client-rum-beacon-processor.service';
import { IngressCertAutoRenewer } from './ingress-cert-auto-renewer.service';
import { K8sNodeAffinityController } from './k8s-node-affinity-controller.service';
import { LogVolumeSpikeBreaker } from './log-volume-spike-breaker.service';
import { PageCacheEvictionGovernor } from './page-cache-eviction-governor.service';
import { RateLimitAnomalyDetector } from './rate-limit-anomaly-detector.service';
import { ServiceDependencyTopologyBuilder } from './service-dependency-topology-builder.service';
import { TcpConnectionPoolRecycler } from './tcp-connection-pool-recycler.service';
import { ZeroDowntimeDeploymentProbe } from './zero-downtime-deployment-probe.service';

describe('SRE Governance & Observability Contracts (#7535)', () => {
  it('evaluates cgroup memory, RUM beacons, certificates, node affinity, and log throttling', () => {
    const tuner = new CgroupMemoryLimitTuner();
    const memStatus = tuner.evaluateStatus(950, 1000);
    expect(memStatus.oomRisk).toBe('critical');
    expect(tuner.tuneLimits(memStatus, 256).actionTaken).toBe('expanded');

    const rum = new ClientRumBeaconProcessor();
    rum.recordBeacon({ lcpMs: 1200, fidMs: 40, clsScore: 0.05 });
    expect(rum.computeReport().overallHealth).toBe('good');

    const certRenewer = new IngressCertAutoRenewer(30);
    expect(certRenewer.evaluateCertificate({ expiresAt: Date.now() + 5 * 86400_000 }).triggerAcme).toBe(true);

    const affinity = new K8sNodeAffinityController();
    expect(affinity.evaluatePlacement('compiler', { 'workload-type': 'compute-intensive' }, 'n1').allowed).toBe(true);
    expect(affinity.evaluatePlacement('compiler', { role: 'database' }, 'n2').allowed).toBe(false);

    const breaker = new LogVolumeSpikeBreaker(1);
    const now = Date.now();
    expect(breaker.evaluate({ timestamp: now, level: 'info' }).shouldLog).toBe(true);
    expect(breaker.evaluate({ timestamp: now, level: 'info' }).isThrottled).toBe(true);
    expect(breaker.evaluate({ timestamp: now, level: 'error' }).shouldLog).toBe(true);
  });

  it('evaluates page cache, rate anomalies, topology cycles, TCP pool recycling, and deployment probes', () => {
    const pageGov = new PageCacheEvictionGovernor(20);
    expect(pageGov.govern({ dirtyRatioPercent: 25 }).triggerSync).toBe(true);

    const anomalyDetector = new RateLimitAnomalyDetector(3);
    expect(
      anomalyDetector.detectAnomaly({ requestCount: 500, historicalMean: 100, historicalStdDev: 50 }).severity,
    ).toBe('critical');

    const topology = new ServiceDependencyTopologyBuilder().buildGraph([
      { parentService: 'api', childService: 'auth' },
      { parentService: 'auth', childService: 'api' },
    ]);
    expect(topology.hasCircularDependency).toBe(true);

    const recycler = new TcpConnectionPoolRecycler(30000);
    expect(recycler.evaluatePool({ idleSockets: 30, maxAgeMs: 45000 }).socketsToClose).toBe(15);

    const probe = new ZeroDowntimeDeploymentProbe();
    expect(probe.validateDeployment('v2', 'v2', true).canShiftTraffic).toBe(true);
    expect(probe.validateDeployment('v1', 'v2', true).canShiftTraffic).toBe(false);
  });
});
