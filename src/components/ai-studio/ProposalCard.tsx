import { useEffect, useState } from 'react';
import type { GpuSpec, Proposal } from '../../models/scene-spec';
import { aiStudioApi } from '../../state/ai-studio-api';

export function ProposalCard(props: { artifactId: string; onUse: (spec: GpuSpec) => void }) {
  const [proposal, setProposal] = useState<Proposal>();
  useEffect(() => {
    aiStudioApi.proposal(props.artifactId).then(setProposal, () => setProposal(undefined));
  }, [props.artifactId]);
  if (!proposal) return null;
  return (
    <div>
      <p>Seen on photos: {proposal.fromPhotos.join(', ') || 'nothing'}</p>
      <p>Not measured, check by hand: {proposal.assumed.join(', ')}</p>
      <p>{proposal.notes}</p>
      <button onClick={() => props.onUse(proposal.spec)}>Use this description</button>
    </div>
  );
}
