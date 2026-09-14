import { useState, useEffect } from "react";
import { useSaveContactMutation, useDeleteContactMutation } from "../../api/contactApi";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import "./EditContactModal.css";

function EditContactModal({ isOpen, onClose, contactPhone, currentSavedName, defaultName }) {
  const [savedName, setSavedName] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [saveContact, { isLoading: isSaving }] = useSaveContactMutation();
  const [deleteContact, { isLoading: isDeleting }] = useDeleteContactMutation();

  useEffect(() => {
    if (isOpen) {
      setSavedName(currentSavedName || defaultName || "");
      setErrorMsg("");
    }
  }, [isOpen, currentSavedName, defaultName]);

  if (!isOpen || !contactPhone) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setErrorMsg("");
      await saveContact({
        contact_phone: contactPhone,
        saved_name: savedName,
      }).unwrap();
      onClose();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Failed to save contact name."));
    }
  };

  const handleReset = async () => {
    try {
      setErrorMsg("");
      await deleteContact(contactPhone).unwrap();
      onClose();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Failed to reset contact name."));
    }
  };

  const isWorking = isSaving || isDeleting;

  return (
    <div className="edit-contact-overlay" onClick={onClose}>
      <div className="edit-contact-modal" onClick={(e) => e.stopPropagation()}>
        <div className="edit-contact-header">
          <h2>Edit Contact Name</h2>
          <button type="button" className="edit-contact-close" onClick={onClose}>
            ×
          </button>
        </div>

        <p className="edit-contact-subtitle">
          This custom name is saved for <strong>you</strong> only. The other user will not see or be notified of this change.
        </p>

        {errorMsg && <div className="edit-contact-error">{errorMsg}</div>}

        <form onSubmit={handleSave}>
          <div className="edit-contact-field">
            <label htmlFor="contact-name-input">Save Name As</label>
            <input
              id="contact-name-input"
              name="savedName"
              type="text"
              value={savedName}
              onChange={(e) => setSavedName(e.target.value)}
              placeholder="Enter contact name..."
              autoFocus
              maxLength={60}
              autoComplete="off"
            />
          </div>

          <div className="edit-contact-actions">
            {currentSavedName && (
              <button
                type="button"
                className="edit-contact-cancel-btn"
                onClick={handleReset}
                disabled={isWorking}
              >
                {isDeleting ? "Resetting..." : "Reset to Original"}
              </button>
            )}

            <button
              type="button"
              className="edit-contact-cancel-btn"
              onClick={onClose}
              disabled={isWorking}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="edit-contact-save-btn"
              disabled={isWorking}
            >
              {isSaving ? "Saving..." : "Save Name"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditContactModal;
