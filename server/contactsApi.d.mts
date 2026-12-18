export function buildApiCandidate(
  body: Record<string, unknown>,
  note?: string,
):
  | {
      candidate: {
        id: string;
        name: string;
        phone: string;
        trade: string;
        recruiter: string;
        currentOwner: string;
        stage: 'new';
      };
      error?: undefined;
    }
  | { error: string; candidate?: undefined };
