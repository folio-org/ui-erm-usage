import {
  QueryClient,
  QueryClientProvider,
} from 'react-query';
import { MemoryRouter } from 'react-router-dom';

import {
  screen,
  waitFor,
} from '@folio/jest-config-stripes/testing-library/react';
import userEvent from '@folio/jest-config-stripes/testing-library/user-event';
import {
  CalloutContext,
  StripesContext,
  useOkapiKy,
  useStripes,
} from '@folio/stripes/core';

import harvesterImpls from '../../test/fixtures/harvesterImpls';
import udp from '../../test/fixtures/udp';
import renderWithIntl from '../../test/jest/helpers';
import {
  API_HARVESTER_IMPL,
  API_UDPS,
} from '../util/constants';
import UDPEditRoute from './UDPEditRoute';

const history = { push: jest.fn() };
const location = { search: '?sort=label' };
const sendCallout = jest.fn();

const udpData = {
  ...udp,
  status: 'active',
};

jest.mock('@folio/stripes-leipzig-components', () => ({
  ...jest.requireActual('@folio/stripes-leipzig-components'),
  Monthpicker: () => null,
}));

const createRenderUDPEditRoute = (client) => (stripes) => renderWithIntl(
  <StripesContext.Provider value={stripes}>
    <CalloutContext.Provider value={{ sendCallout }}>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <UDPEditRoute
            history={history}
            location={location}
            match={{ params: { id: udp.id } }}
            stripes={stripes}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </CalloutContext.Provider>
  </StripesContext.Provider>
);

describe('UDPEditRoute', () => {
  let stripes;
  let ky;
  let udpRecord;
  let sharedQueryClient;
  let renderUDPEditRoute;

  const mockGet = () => {
    ky.get.mockImplementation((url) => {
      let response;

      switch (url) {
        case API_HARVESTER_IMPL:
          response = harvesterImpls[0];
          break;
        case `${API_UDPS}/${udp.id}`:
          response = udpRecord;
          break;
        default:
          throw new Error(`Unexpected GET URL: ${url}`);
      }

      return {
        json: jest.fn().mockResolvedValue(response),
      };
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();

    stripes = useStripes();
    udpRecord = udpData;
    sharedQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    renderUDPEditRoute = createRenderUDPEditRoute(sharedQueryClient);

    ky = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
    };

    useOkapiKy.mockReturnValue(ky);

    mockGet();
  });

  test('saves the UDP and navigates to its view', async () => {
    renderUDPEditRoute(stripes);

    await userEvent.type(
      await screen.findByRole('textbox', { name: /provider name/i }), ' edited'
    );

    await userEvent.click(screen.getByRole('button', { name: /Save & close/ }));

    expect(ky.put).toHaveBeenCalledWith(`${API_UDPS}/${udp.id}`, expect.objectContaining({ json: expect.any(Object) }));

    expect(history.push).toHaveBeenCalledWith(`/eusage/view/${udp.id}?sort=label`);
  });

  test('navigates to the UDP view when the form is closed', async () => {
    renderUDPEditRoute(stripes);

    await userEvent.click(await screen.findByRole('button', { name: /cancel/i }));

    expect(history.push).toHaveBeenCalledWith(`/eusage/view/${udp.id}?sort=label`);
    expect(ky.put).not.toHaveBeenCalled();
  });

  test('shows an error and keeps the form open when updating the UDP fails', async () => {
    const error = new Error('Update failed');

    ky.put.mockRejectedValueOnce(error);

    renderUDPEditRoute(stripes);

    await userEvent.type(
      await screen.findByRole('textbox', { name: /provider name/i }), ' edited'
    );

    await userEvent.click(
      screen.getByRole('button', { name: /Save & close/ })
    );

    expect(sendCallout).toHaveBeenCalledTimes(1);
    expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error',
      message: expect.stringContaining(error.message),
      timeout: 0,
    }));

    expect(document.querySelector('#form-udp')).toBeInTheDocument();
    expect(history.push).not.toHaveBeenCalled();
  });

  test('shows the message of the backend when updating the UDP fails', async () => {
    const error = Object.assign(new Error('Request failed with status code 422 Unprocessable Entity'), {
      response: new Response(
        JSON.stringify({ errors: [{ message: 'Provider name already exists' }] }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      ),
    });

    ky.put.mockRejectedValueOnce(error);

    renderUDPEditRoute(stripes);

    await userEvent.type(
      await screen.findByRole('textbox', { name: /provider name/i }), ' edited'
    );

    await userEvent.click(
      screen.getByRole('button', { name: /Save & close/ })
    );

    await waitFor(() => {
      expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
        type: 'error',
        message: 'Error: Provider name already exists',
      }));
    });
  });

  test('shows an error when loading the UDP fails', async () => {
    const error = new Error('Loading the UDP failed');

    ky.get.mockImplementation((url) => ({
      json: url === API_HARVESTER_IMPL
        ? jest.fn().mockResolvedValue(harvesterImpls[0])
        : jest.fn().mockRejectedValue(error),
    }));

    renderUDPEditRoute(stripes);

    await waitFor(() => {
      expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
        type: 'error',
        message: expect.stringContaining(error.message),
      }));
    });

    expect(sendCallout).toHaveBeenCalledTimes(1);
    // as before, the form is shown without the data of the UDP
    expect(await screen.findByRole('textbox', { name: /provider name/i })).toHaveValue('');
  });

  test('shows updated UDP data when edit is reopened after saving', async () => {
    const updatedUdp = {
      ...udpData,
      label: 'Updated provider name',
    };

    const { unmount } = renderUDPEditRoute(stripes);

    const providerName = await screen.findByRole(
      'textbox',
      { name: /provider name/i }
    );

    await userEvent.clear(providerName);
    await userEvent.type(providerName, updatedUdp.label);

    // The subsequent GET request should return the updated record.
    udpRecord = updatedUdp;

    await userEvent.click(screen.getByRole('button', { name: /Save & close/ }));

    expect(ky.put).toHaveBeenCalled();

    expect(history.push).toHaveBeenCalledWith(`/eusage/view/${udp.id}?sort=label`);

    unmount();

    renderUDPEditRoute(stripes);

    expect(
      await screen.findByRole('textbox', { name: /provider name/i })
    ).toHaveValue(updatedUdp.label);
  });
});
