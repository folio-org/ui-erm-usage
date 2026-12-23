import { FORM_ERROR } from 'final-form';

import { waitFor } from '@folio/jest-config-stripes/testing-library/react';
import {
  CalloutContext,
  useOkapiKy,
} from '@folio/stripes/core';

import harvesterImpls from '../../test/fixtures/harvesterImpls';
import renderWithIntl from '../../test/jest/helpers';
import UDPForm from '../components/views/UDPForm';
import {
  API_HARVESTER_IMPL,
  API_UDPS,
} from '../util/constants';
import UDPCreateRoute from './UDPCreateRoute';

jest.mock('../components/views/UDPForm', () => jest.fn(() => null));

const history = { push: jest.fn() };
const location = { search: '?sort=label' };
const sendCallout = jest.fn();

const renderUDPCreateRoute = () => renderWithIntl(
  <CalloutContext.Provider value={{ sendCallout }}>
    <UDPCreateRoute
      history={history}
      location={location}
    />
  </CalloutContext.Provider>
);

const getFormProps = async () => {
  await waitFor(() => {
    expect(UDPForm).toHaveBeenCalled();
  });

  return UDPForm.mock.calls[UDPForm.mock.calls.length - 1][0];
};

describe('UDPCreateRoute', () => {
  let ky;

  const mockGetHarvesterImpls = (json) => {
    ky.get.mockImplementation((url) => {
      if (url !== API_HARVESTER_IMPL) throw new Error(`Unexpected GET URL: ${url}`);

      return { json };
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();

    ky = {
      get: jest.fn(),
      post: jest.fn(),
    };

    useOkapiKy.mockReturnValue(ky);

    mockGetHarvesterImpls(jest.fn().mockResolvedValue(harvesterImpls[0]));
  });

  it('sets initial values from the default harvester implementation', async () => {
    renderUDPCreateRoute();

    const { data, initialValues } = await getFormProps();

    expect(data).toEqual({ harvesterImpls });
    expect(initialValues).toEqual({
      status: 'active',
      harvestingConfig: {
        harvestingStatus: 'active',
        reportRelease: '5.1',
        sushiConfig: {
          serviceType: 'cs51',
        },
      },
    });
  });

  it('navigates to the UDP list when the form is closed', async () => {
    renderUDPCreateRoute();

    const { handlers } = await getFormProps();

    handlers.onClose();

    expect(history.push).toHaveBeenCalledWith('/eusage?sort=label');
  });

  it('navigates to the created UDP after successful creation', async () => {
    const values = { label: 'Provider' };

    ky.post.mockResolvedValue(new Response(JSON.stringify({ ...values, id: 'created-udp-id' })));

    renderUDPCreateRoute();

    const { onSubmit } = await getFormProps();

    expect(await onSubmit(values)).toBeUndefined();

    expect(ky.post).toHaveBeenCalledWith(API_UDPS, { json: values });
    expect(history.push).toHaveBeenCalledWith('/eusage/view/created-udp-id?sort=label');
    expect(sendCallout).not.toHaveBeenCalled();
  });

  it('shows an error when creating a UDP fails', async () => {
    const error = new Error('Create failed');

    ky.post.mockRejectedValue(error);

    renderUDPCreateRoute();

    const { onSubmit } = await getFormProps();

    expect(await onSubmit({ label: 'Provider' })).toEqual({
      [FORM_ERROR]: error.message,
    });

    expect(sendCallout).toHaveBeenCalledTimes(1);
    expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error',
      message: expect.stringContaining(error.message),
      timeout: 0,
    }));

    expect(history.push).not.toHaveBeenCalled();
  });

  it('shows an error when loading harvester implementations fails', async () => {
    const error = new Error('Loading harvester implementations failed');

    mockGetHarvesterImpls(jest.fn().mockRejectedValue(error));

    renderUDPCreateRoute();

    await waitFor(() => {
      expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
        type: 'error',
        message: expect.stringContaining(error.message),
      }));
    });

    expect(sendCallout).toHaveBeenCalledTimes(1);

    const { data } = await getFormProps();

    expect(data).toEqual({ harvesterImpls: [] });
  });
});
