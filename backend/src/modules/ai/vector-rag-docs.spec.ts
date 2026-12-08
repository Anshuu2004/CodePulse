import { VectorRagDocsService } from './vector-rag-docs.service';

describe('VectorRagDocsService (#7553)', () => {
  it('indexes and searches developer documentation chunks', () => {
    const rag = new VectorRagDocsService();
    const initialSize = rag.getIndexSize();

    rag.indexDocument({
      docId: 'doc-ts-map',
      library: 'typescript-std',
      symbol: 'Map.prototype.get',
      content: 'Returns a specified element from a Map object.',
      score: 0.98,
    });

    expect(rag.getIndexSize()).toBe(initialSize + 1);
    const matches = rag.searchDocs('Map.prototype.get');
    expect(matches).toHaveLength(1);
    expect(matches[0].docId).toBe('doc-ts-map');
  });
});
