import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useConfirm } from "../../../hooks/useConfirm";
import { useToast } from "../../contract/hooks/useToast";
import {
  createScheduledMessage,
  fetchChannels,
  fetchDataSources,
  fetchScheduledMessage,
  previewScheduledMessage,
  updateScheduledMessage,
} from "../api/scheduledMessageApi";
import {
  DAYS,
  DEFAULT_TARGETS,
  FALLBACK_MESSENGERS,
  getSettingLabel,
  getSettingType,
  isSameTarget,
  LIST_PATH,
  normalizeChannel,
  toTargetRequests,
  toTimeInput,
} from "../constants";

const createInitialForm = () => ({
  name: "",
  dataSource: "",
  targets: DEFAULT_TARGETS,
  content: "",
  settings: {},
  sendTime: "06:00",
  sendDays: [],
  enabled: true,
});

const createFormFromMessage = (message) => ({
  name: message.name ?? "",
  dataSource: message.dataSource ?? "",
  targets: toTargetRequests(message.targets),
  content: message.content ?? "",
  settings: message.settings ?? {},
  sendTime: toTimeInput(message.sendTime),
  sendDays: message.sendDays ?? [],
  enabled: message.enabled ?? true,
});

// 기본 상수를 복사해 입력란끼리 배열을 공유하지 않게 한다.
const cloneSettings = (settings) => JSON.parse(JSON.stringify(settings ?? {}));

const isEmptyNumber = (value) => value === "" || value === null || Number.isNaN(Number(value));

export function useScheduledMessageForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = id !== undefined;
  const { toast, showToast } = useToast();
  const { confirm, confirmModal } = useConfirm();
  const contentRef = useRef(null);

  const [form, setForm] = useState(createInitialForm);
  const [loading, setLoading] = useState(isEdit);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [dataSources, setDataSources] = useState([]);
  const [dataSourcesLoading, setDataSourcesLoading] = useState(true);
  const [dataSourcesError, setDataSourcesError] = useState("");

  const [messengers, setMessengers] = useState([]);
  const [messengersLoading, setMessengersLoading] = useState(true);
  const [messengersError, setMessengersError] = useState(false);
  // 채널 목록을 못 받은 메신저에서 직접 입력 중인 채널 이름 { [platform]: string }
  const [channelDrafts, setChannelDrafts] = useState({});

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    let active = true;

    fetchDataSources()
      .then((data) => {
        if (active) setDataSources(Array.isArray(data) ? data : []);
      })
      .catch((fetchError) => {
        if (active) setDataSourcesError(fetchError.message || "데이터 종류를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setDataSourcesLoading(false);
      });

    // 메신저별 채널 목록. 요청 자체가 실패하면 모든 메신저를 직접 입력으로 받는다.
    fetchChannels()
      .then((data) => {
        if (active) setMessengers(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setMessengersError(true);
      })
      .finally(() => {
        if (active) setMessengersLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isEdit) return;

    let active = true;
    setLoading(true);
    fetchScheduledMessage(id)
      .then((message) => {
        if (active) setForm(createFormFromMessage(message));
      })
      .catch((fetchError) => {
        if (!active) return;
        if (fetchError.status === 404) setNotFound(true);
        else setLoadError(fetchError.message || "메시지를 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  // 새 메시지는 첫 번째 데이터 종류와 그 기본 템플릿·상수로 시작한다.
  useEffect(() => {
    if (isEdit || dataSources.length === 0) return;
    setForm((current) => {
      if (current.dataSource) return current;
      const [first] = dataSources;
      return {
        ...current,
        dataSource: first.type,
        content: first.defaultContent ?? "",
        settings: cloneSettings(first.defaultSettings),
      };
    });
  }, [isEdit, dataSources]);

  const selectedDataSource = dataSources.find((source) => source.type === form.dataSource) ?? null;

  // 입력란 모양은 데이터 종류의 기본 상수를 따르고, 기본값에 없는 키는 현재 값으로 판단한다.
  const defaultSettings = selectedDataSource?.defaultSettings ?? {};
  const settingFields = [...new Set([...Object.keys(defaultSettings), ...Object.keys(form.settings)])]
    .map((key) => ({
      key,
      label: getSettingLabel(key),
      type: getSettingType(key in defaultSettings ? defaultSettings[key] : form.settings[key]),
      value: form.settings[key],
    }));

  // 메신저별 고를 수 있는 채널. 목록에 없지만 저장돼 있는 채널도 보여 줘서 해제할 수 있게 한다.
  const messengerOptions = (messengersError ? FALLBACK_MESSENGERS : messengers).map((messenger) => {
    const selectedChannels = form.targets
      .filter((target) => target.platform === messenger.platform)
      .map((target) => target.channel);
    const options = [...new Set([...(messenger.channels ?? []), ...selectedChannels])];
    return {
      ...messenger,
      options: options.map((channel) => ({ channel, selected: selectedChannels.includes(channel) })),
      draft: channelDrafts[messenger.platform] ?? "",
    };
  });
  const selectedPlatforms = [...new Set(form.targets.map((target) => target.platform))];

  const toggleTarget = (platform, channel) => {
    const target = { platform, channel };
    setForm((current) => ({
      ...current,
      targets: current.targets.some((item) => isSameTarget(item, target))
        ? current.targets.filter((item) => !isSameTarget(item, target))
        : [...current.targets, target],
    }));
    setError("");
  };

  const changeChannelDraft = (platform, value) => {
    setChannelDrafts((current) => ({ ...current, [platform]: value }));
  };

  const addDraftTarget = (platform) => {
    const channel = normalizeChannel(channelDrafts[platform]);
    if (!channel) return;
    const target = { platform, channel };
    setForm((current) => ({
      ...current,
      targets: current.targets.some((item) => isSameTarget(item, target))
        ? current.targets
        : [...current.targets, target],
    }));
    setChannelDrafts((current) => ({ ...current, [platform]: "" }));
    setError("");
  };

  const changeField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const applyDefaults = (source) => ({
    content: source?.defaultContent ?? "",
    settings: cloneSettings(source?.defaultSettings),
  });

  const changeDataSource = async (type) => {
    if (type === form.dataSource) return;
    const source = dataSources.find((item) => item.type === type);

    // 수정 중에는 기존 템플릿을 지킬지 묻는다. 생성 중에는 바로 기본값으로 채운다.
    // 취소해도 데이터 종류는 바뀌고, 기존 템플릿·상수만 유지된다.
    const useDefaults = !isEdit ||
      (await confirm({
        title: "데이터 종류 변경",
        message: "데이터 종류를 바꾸면 기존 템플릿이 맞지 않을 수 있습니다.\n템플릿과 상수를 새 데이터 종류의 기본값으로 바꾸시겠습니까?",
        confirmLabel: "기본값으로 바꾸기",
        cancelLabel: "기존 템플릿 유지",
      }));

    setForm((current) => ({
      ...current,
      dataSource: type,
      ...(useDefaults ? applyDefaults(source) : {}),
    }));
    setPreviewResult(null);
    setError("");
  };

  const resetToDefaults = async () => {
    if (!selectedDataSource) return;
    const ok = await confirm({
      title: "기본값으로 되돌리기",
      message: "템플릿과 상수를 기본값으로 되돌리시겠습니까?\n입력란만 바뀌며, 저장은 따로 눌러야 합니다.",
      confirmLabel: "되돌리기",
    });
    if (!ok) {
      return;
    }
    setForm((current) => ({ ...current, ...applyDefaults(selectedDataSource) }));
    setError("");
  };

  const toggleDay = (day) => {
    setForm((current) => {
      const selected = current.sendDays.includes(day)
        ? current.sendDays.filter((value) => value !== day)
        : [...current.sendDays, day];
      return {
        ...current,
        sendDays: DAYS.map((item) => item.value).filter((value) => selected.includes(value)),
      };
    });
    setError("");
  };

  const changeSetting = (key, value) => {
    setForm((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
    setError("");
  };

  const changeSettingItem = (key, index, value) => {
    setForm((current) => ({
      ...current,
      settings: {
        ...current.settings,
        [key]: (current.settings[key] ?? []).map((item, itemIndex) => (itemIndex === index ? value : item)),
      },
    }));
    setError("");
  };

  const addSettingItem = (key) => {
    setForm((current) => ({
      ...current,
      settings: { ...current.settings, [key]: [...(current.settings[key] ?? []), ""] },
    }));
  };

  const removeSettingItem = (key, index) => {
    setForm((current) => ({
      ...current,
      settings: {
        ...current.settings,
        [key]: (current.settings[key] ?? []).filter((_, itemIndex) => itemIndex !== index),
      },
    }));
    setError("");
  };

  // 커서 위치에 {{이름}} 을 넣고, 넣은 뒤로 커서를 옮긴다.
  const insertVariable = (name) => {
    const token = `{{${name}}}`;
    const textarea = contentRef.current;
    const start = textarea?.selectionStart ?? form.content.length;
    const end = textarea?.selectionEnd ?? form.content.length;

    setForm((current) => ({
      ...current,
      content: current.content.slice(0, start) + token + current.content.slice(end),
    }));
    window.requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    });
  };

  // 요청용 상수 객체를 만든다. 비워 둔 숫자는 빼서 서버가 기본값으로 채우게 한다.
  const buildSettings = () => {
    const settings = {};
    settingFields.forEach(({ key, type, value }) => {
      if (value === undefined) return;

      if (type === "number") {
        if (!isEmptyNumber(value)) settings[key] = Number(value);
      } else if (type === "numberArray") {
        const items = (value ?? []).filter((item) => !isEmptyNumber(item)).map(Number);
        if (items.length > 0) settings[key] = items;
      } else {
        settings[key] = value;
      }
    });
    return settings;
  };

  const handlePreview = async () => {
    setPreviewError("");
    if (!form.dataSource) {
      setPreviewError("데이터 종류를 선택해주세요.");
      return;
    }
    if (!form.content.trim()) {
      setPreviewError("템플릿을 입력해주세요.");
      return;
    }
    setPreviewLoading(true);
    setPreviewResult(null);
    try {
      const result = await previewScheduledMessage({
        dataSource: form.dataSource,
        content: form.content,
        settings: buildSettings(),
        platforms: selectedPlatforms,
      });
      setPreviewResult(result);
    } catch (previewFetchError) {
      setPreviewError(previewFetchError.message || "미리보기를 만들지 못했습니다.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const validate = () => {
    if (!form.name.trim()) return "이름을 입력해주세요.";
    if (!form.dataSource) return "데이터 종류를 선택해주세요.";
    if (form.targets.length === 0) return "발송 대상을 하나 이상 선택해주세요.";
    if (!form.sendTime) return "발송 시각을 입력해주세요.";
    if (form.sendDays.length === 0) return "발송 요일을 하나 이상 선택해주세요.";
    if (!form.content.trim()) return "템플릿을 입력해주세요.";
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    const payload = {
      name: form.name.trim(),
      dataSource: form.dataSource,
      targets: form.targets,
      content: form.content,
      settings: buildSettings(),
      sendTime: form.sendTime,
      sendDays: form.sendDays,
      enabled: form.enabled,
    };

    setSubmitting(true);
    setError("");
    try {
      if (isEdit) await updateScheduledMessage(id, payload);
      else await createScheduledMessage(payload);
      navigate(LIST_PATH);
    } catch (submitError) {
      setError(submitError.message || "메시지를 저장하지 못했습니다.");
      showToast("error", "메시지를 저장하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    isEdit,
    loading,
    notFound,
    loadError,
    toast,
    confirmModal,
    onCancel: () => navigate(LIST_PATH),
    basic: {
      form,
      dataSources,
      dataSourcesLoading,
      dataSourcesError,
      selectedDataSource,
      onFieldChange: changeField,
      onDataSourceChange: changeDataSource,
      onToggleDay: toggleDay,
    },
    targets: {
      messengers: messengerOptions,
      loading: messengersLoading,
      error: messengersError,
      count: form.targets.length,
      onToggle: toggleTarget,
      onDraftChange: changeChannelDraft,
      onDraftAdd: addDraftTarget,
    },
    template: {
      content: form.content,
      contentRef,
      canReset: Boolean(selectedDataSource),
      onContentChange: (value) => changeField("content", value),
      onReset: resetToDefaults,
    },
    settings: {
      fields: settingFields,
      onChange: changeSetting,
      onItemChange: changeSettingItem,
      onItemAdd: addSettingItem,
      onItemRemove: removeSettingItem,
    },
    variables: {
      variables: selectedDataSource?.variables ?? [],
      onInsert: insertVariable,
    },
    preview: {
      loading: previewLoading,
      result: previewResult,
      error: previewError,
      onPreview: handlePreview,
    },
    actions: {
      error,
      submitting,
      onCancel: () => navigate(LIST_PATH),
    },
    onSubmit: handleSubmit,
  };
}
