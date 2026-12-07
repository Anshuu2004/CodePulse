import { ClickHouseService } from '../analytics/clickhouse.service';
import { ClickhouseFinOpsLedgerService } from './clickhouse-finops-ledger.service';

describe('ClickhouseFinOpsLedgerService', () => {
  it('accepts optional ClickHouseService dependency and rolls up ledger entries', async () => {
    const mockClickHouse = {} as ClickHouseService;
    const service = new ClickhouseFinOpsLedgerService(mockClickHouse);

    service.recordEntry({
      eventTime: new Date('2026-05-01T00:00:00.000Z'),
      orgId: 'org-1',
      tenantId: 'tenant-1',
      executionId: 'exec-1',
      costCategory: 'CPU_EBPF',
      cpuCoreNanoseconds: BigInt(1_000_000_000),
      memoryPeakBytes: BigInt(1024 * 1024),
      diskReadBytes: BigInt(0),
      diskWriteBytes: BigInt(0),
      redisBytesAllocated: BigInt(0),
      llmPromptTokens: 0,
      llmCompletionTokens: 0,
      llmModelSku: 'none',
      costMicrocents: BigInt(50_000_000),
      otelTraceId: 'trace-1',
      otelBaggage: '',
    });

    const summary = service.getTenantCostSummary('tenant-1');
    expect(summary.eventCount).toBe(1);
    expect(summary.totalCostUsd).toBe(0.5);
    expect(service.getOrgMonthToDateCostUsd('org-1')).toBe(0.5);

    const flushed = await service.flush();
    expect(flushed).toBe(1);
    expect(service.getLedgerStats().totalFlushedEntries).toBe(1);
  });
});
