// music-metadata is ESM-only, not loadable by Jest
jest.mock("music-metadata", () => ({ parseStream: jest.fn() }), {
  virtual: true,
})
jest.mock(`${process.cwd()}/lib/utility/axios`, () => ({ get: jest.fn() }))
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: {
    getById: jest.fn(),
    updateJob: jest.fn(),
  },
}))
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/job/resultHandler`,
  () => ({ handleResult: jest.fn() }),
)

const axios = require(`${process.cwd()}/lib/utility/axios`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const { fetchJob, completeSteps } = require(
  `${process.cwd()}/components/WebServer/controllers/job/fetchHandler`,
)

// Last steps stored while the job was running (conversation 6aba2f58, 28/09)
const runningSteps = () => ({
  diarization: { progress: 1, required: true, status: "started" },
  postprocessing: { progress: 0, required: true, status: "pending" },
  preprocessing: { progress: 1, required: true, status: "done" },
  punctuation: { required: false },
  transcription: { progress: 0.857, required: true, status: "started" },
})

beforeEach(() => {
  jest.clearAllMocks()
  model.conversations.getById.mockResolvedValue([
    {
      metadata: {
        transcription: { transcriptionConfig: { modelType: "whisper" } },
      },
    },
  ])
})

test("completeSteps closes required steps and leaves optional ones", () => {
  expect(completeSteps(runningSteps())).toEqual({
    diarization: { progress: 1, required: true, status: "done" },
    postprocessing: { progress: 1, required: true, status: "done" },
    preprocessing: { progress: 1, required: true, status: "done" },
    punctuation: { required: false },
    transcription: { progress: 1, required: true, status: "done" },
  })
  expect(completeSteps(undefined)).toEqual({})
})

test("done job gets its steps closed", async () => {
  axios.get.mockImplementation(async (url) =>
    url.includes("/job/") ? { state: "done", result_id: "res-1" } : {},
  )
  const conv_job = {
    transcription: {
      job_id: "job-1",
      endpoint: "whisper",
      state: "started",
      steps: runningSteps(),
    },
  }

  await fetchJob("conv-1", conv_job)

  const saved = model.conversations.updateJob.mock.calls[0][1].transcription
  expect(saved.state).toBe("done")
  expect(saved.result_id).toBe("res-1")
  expect(saved.steps.transcription).toEqual({
    progress: 1,
    required: true,
    status: "done",
  })
  expect(saved.steps.postprocessing.status).toBe("done")
})

test("running job keeps the steps sent by the gateway", async () => {
  const steps = runningSteps()
  axios.get.mockResolvedValue({ state: "started", steps })
  const conv_job = {
    transcription: {
      job_id: "job-1",
      endpoint: "whisper",
      state: "started",
      steps: {},
    },
  }

  await fetchJob("conv-1", conv_job)

  const saved = model.conversations.updateJob.mock.calls[0][1].transcription
  expect(saved.steps).toEqual(steps)
})
